import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import authRoutes from './modules/auth/auth.routes.js';
import orgRoutes from './modules/organizations/org.routes.js';
import requestRoutes from './modules/requests/request.routes.js';
import userRoutes from './modules/users/user.routes.js';
import employeeRoutes from './modules/employees/employee.routes.js';
import departmentRoutes from './modules/departments/department.routes.js';
import systemRoutes from './modules/system/system.routes.js';

import superAdminRoutes from './modules/superadmin/superadmin.routes.js'
import orgAdminRoutes from './modules/orgadmin/orgadmin.routes.js'
import hrRoutes from './modules/hr/hr.routes.js'
import notificationRoutes from './modules/notifications/notification.routes.js'
const app = express();

// ==========================================
// 1. GLOBAL MIDDLEWARES
// ==========================================
// Security headers
app.use(helmet({
  contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false,
})); 
// Enable Cross-Origin Resource Sharing (allow React frontend to connect)
app.use(cors()); 
// Parse incoming JSON payloads
app.use(express.json()); 
// Parse URL-encoded payloads
app.use(express.urlencoded({ extended: true })); 
// HTTP request logger for development
app.use(morgan('dev')); 

// ==========================================
// 2. ROOT & HEALTH CHECK ROUTE
// ==========================================
// FIX: Added the root route so you don't get "Cannot GET /"
app.get('/', (req, res) => {
  res.status(200).send('HRMS Backend API is running!');
});
// The health check route
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'success', 
    message: 'HRMS API is running flawlessly!' 
  });
});

// ==========================================
// 3. FEATURE ROUTES (To be connected later)
// ==========================================
app.use((req, res, next) => {
  console.log(`Incoming request: ${req.method} ${req.url}`);
  next();
});
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/organizations', orgRoutes);
// app.use('/api/v1/templates', requestRoutes);
app.use('/api/v1/requests', requestRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/employees', employeeRoutes);
app.use('/api/v1/departments', departmentRoutes);
app.use('/api/v1/system', systemRoutes);

app.use('/api/v1/superadmin', superAdminRoutes)
app.use('/api/v1/orgadmin', orgAdminRoutes);
app.use('/api/v1/hr', hrRoutes);
app.use('/api/v1/notifications', notificationRoutes);

// ==========================================
// 4. GLOBAL ERROR HANDLER
// ==========================================
// We will connect your error.middleware.js here later
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ status: 'error', message: 'Something went wrong!' });
});

export default app;