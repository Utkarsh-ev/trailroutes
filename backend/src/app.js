const express = require('express');
const cors = require('cors');
const authRoutes = require('./modules/auth/auth.routes');
const usersRoutes = require('./modules/users/users.routes');
const routesRoutes = require('./modules/routes/routes.routes');
const reportsRoutes = require('./modules/reports/reports.routes');
const groupsRoutes = require('./modules/groups/groups.routes');
const adminRoutes = require('./modules/admin/admin.routes');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'TrailRoutes API',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/routes', routesRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/groups', groupsRoutes);
app.use('/api/admin', adminRoutes);

module.exports = app;