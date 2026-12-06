require('dotenv').config();
const app = require('./app');

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`TrailRoutes server running on http://localhost:${PORT}`);
});