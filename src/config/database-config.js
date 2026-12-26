const mongoose = require('mongoose');

const { DB_URL } = require('./server-config');

const RETRY_MS = 15000;

let lastError = null;

const isConnected = () => mongoose.connection.readyState === 1;

// Safe to show publicly: the kind of failure, never the address or login.
const getStatus = () => {
    if (isConnected()) return { connected: true };
    return { connected: false, reason: lastError || 'Still connecting' };
}

const describe = (error) => {
    if (!DB_URL) return 'DB_URL is not set';
    const text = `${error.message} ${error.reason?.message || ''}`;
    if (/auth/i.test(text)) return 'Login refused';
    if (/ENOTFOUND|querySrv|ENODATA/i.test(text)) return 'Database address not found';
    if (/whitelist|selection|timed? ?out|ECONN|ssl|tls/i.test(text)) return 'Database not reachable';
    return error.name;
}

// Keeps trying, so the server recovers by itself once the database is back.
const connect = async () => {
    try {
        await mongoose.connect(DB_URL, { serverSelectionTimeoutMS: 10000 });
        lastError = null;
        console.log('Mongo db connected');
    } catch (error) {
        lastError = describe(error);
        console.error(`Mongo db connection failed: ${lastError}`);
        setTimeout(connect, RETRY_MS);
    }
}

module.exports = {
    connect,
    getStatus,
    isConnected
}
