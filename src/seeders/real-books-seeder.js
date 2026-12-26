// Turns the generated placeholder books ("Book Title 12") into real ones.
// Records are updated in place, so shelves that point at them keep working.
// Safe to run again: books without a placeholder title are never touched.
//
// Run it with: node src/seeders/real-books-seeder.js
// Page counts, ratings and covers come from https://openlibrary.org
const mongoose = require('mongoose');
const Author = require('../models/author');
const Book = require('../models/book');
const Genre = require('../models/genre');
const books = require('./real-books.json');

const PLACEHOLDER = /^Book Title \d+$/;

const toIds = async (Model) =>
    new Map((await Model.find().lean()).map(({ _id, name }) => [name, _id]));

const seedRealBooks = async () => {
    const [placeholders, existing, authors, genres] = await Promise.all([
        Book.find({ title: PLACEHOLDER }).select('_id title').lean(),
        Book.find({ title: { $in: books.map((book) => book.title) } }).distinct('title'),
        toIds(Author),
        toIds(Genre),
    ]);
    const waiting = books.filter((book) => !existing.includes(book.title));

    // Check everything first, so a gap in the data changes nothing.
    const updates = placeholders.slice(0, waiting.length).map(({ _id, title }, index) => {
        const book = waiting[index];
        const author = authors.get(book.author);
        const genreIds = book.genres.map((name) => genres.get(name));
        if (!author || genreIds.includes(undefined)) {
            throw new Error(`Missing author or genre for "${book.title}"`);
        }
        return {
            updateOne: {
                filter: { _id, title },
                update: { $set: { ...book, author, genres: genreIds } },
            },
        };
    });
    if (updates.length === 0) return 0;
    const { modifiedCount } = await Book.bulkWrite(updates);
    return modifiedCount;
};

if (require.main === module) {
    const { DB_URL } = require('../config/server-config');
    mongoose
        .connect(DB_URL)
        .then(seedRealBooks)
        .then((count) => console.log(`Replaced ${count} placeholder books`))
        .catch((error) => {
            console.error(`No books were replaced: ${error.message}`);
            process.exitCode = 1;
        })
        .finally(() => mongoose.disconnect());
}

module.exports = { seedRealBooks };
