/**
 * Nahsan — Node.js Serving Engine
 * This provides a high-performance Node.js environment to serve the 
 * frontend and handle real-time career notifications.
 */

const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from the root directory
app.use(express.static(__dirname));

app.get('/api/status', (req, res) => {
    res.json({
        status: "Online",
        engine: "Node.js",
        version: process.version,
        timestamp: new Date().toISOString()
    });
});

app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 Node.js Serving Engine running at http://localhost:${PORT}`);
});
