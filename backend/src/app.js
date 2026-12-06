const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json()); // Lets Express read incoming JSON bodies into req.body

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'TrailRoutes API',
    timestamp: new Date().toISOString(),
  });
});

module.exports = app;