const mongoose = require('mongoose');
const BookShelf = require('../models/book-shelf');
const Book = require('../models/book');
const User = require('../models/user');
const { DB_URL } = require('../config/server-config');

// Your actual shelf names (lowercase with underscores)
const SHELF_NAMES = ['want_to_read', 'currently_reading', 'read'];

async function seedBooksToShelves() {
    try {
        await mongoose.connect(DB_URL);
        console.log('Connected to MongoDB');

        // Delete wrongly named shelves I created earlier
        const deleted = await BookShelf.deleteMany({ 
            name: { $in: ['Want to Read', 'Currently Reading', 'Read'] }
        });
        console.log(`Deleted ${deleted.deletedCount} wrongly named shelves`);

        // Get all books
        const books = await Book.find().select('_id');
        if (books.length === 0) {
            console.log('No books found! Please seed books first.');
            process.exit(1);
        }
        console.log(`Found ${books.length} books`);

        // Get existing shelves with correct names
        const shelves = await BookShelf.find({ name: { $in: SHELF_NAMES }});
        console.log(`Found ${shelves.length} existing shelves to update`);

        // Shuffle books
        const shuffled = books.sort(() => 0.5 - Math.random());

        for (const shelf of shelves) {
            let booksToAdd;
            if (shelf.name === 'want_to_read') {
                booksToAdd = shuffled.slice(0, 15).map(b => b._id);
            } else if (shelf.name === 'currently_reading') {
                booksToAdd = shuffled.slice(15, 20).map(b => b._id);
            } else if (shelf.name === 'read') {
                booksToAdd = shuffled.slice(20, 35).map(b => b._id);
            }

            // Add only books not already in shelf
            const existingIds = shelf.books.map(b => b.toString());
            const newBooks = booksToAdd.filter(id => !existingIds.includes(id.toString()));

            if (newBooks.length > 0) {
                shelf.books.push(...newBooks);
                await shelf.save();
                console.log(`Added ${newBooks.length} books to "${shelf.name}"`);
            } else {
                console.log(`"${shelf.name}" already has books, skipping`);
            }
        }

        console.log('\n✅ Successfully seeded books to shelves!');
        mongoose.connection.close();
        console.log('Database connection closed');

    } catch (error) {
        console.error('Error seeding books to shelves:', error);
        mongoose.connection.close();
        process.exit(1);
    }
}

seedBooksToShelves();
