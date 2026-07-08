# Office Management App - Backend

This is the backend service for the Office Management App, providing a robust RESTful API and real-time communication capabilities. It is built with Node.js, Express, and Prisma ORM using a PostgreSQL database.

## 🚀 Features

*   **RESTful API**: Modular architecture handling auth, organizations, departments, employees, HR, requests, and notifications.
*   **Real-time Communication**: Integrated Socket.io for instant notifications and updates across the platform.
*   **Role-Based Access Control (RBAC)**: Secure endpoints protected by JWT and role-based middleware (Super Admin, Org Admin, HR Manager, Dept Admin, Employee).
*   **Database Management**: Prisma ORM for type-safe database queries and migrations with PostgreSQL.
*   **Security**: Secured with Helmet, bcrypt for password hashing, and CORS.
*   **Database Seeding**: Automated scripts to populate the database with initial organizations, users, and roles.

## 🛠️ Technologies Used

*   **Core**: Node.js, Express.js
*   **Database & ORM**: PostgreSQL, Prisma
*   **Authentication & Security**: JSON Web Tokens (JWT), bcrypt, Helmet, CORS
*   **Real-time**: Socket.io
*   **Logging**: Morgan
*   **Utilities**: dotenv, faker-js (for seeding)

## 📁 Project Structure

*   `src/`: Contains the main application source code.
    *   `src/modules/`: Feature-based modules (auth, users, employees, hr, organizations, etc.).
    *   `src/config/`: Configuration files (e.g., database, socket).
    *   `src/middlewares/`: Express middlewares for authentication, error handling, etc.
    *   `src/utils/`: Utility functions and helpers.
*   `prisma/`: Prisma schema (`schema.prisma`), database migrations, and seed scripts.
*   `.env`: Environment variables (not tracked in Git).

## ⚙️ Setup Instructions

1.  **Clone the repository and navigate to the backend directory:**
    ```bash
    cd backend
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Configure Environment Variables:**
    Create a `.env` file in the root directory:
    ```env
    PORT=5000
    DATABASE_URL="postgresql://USER:PASSWORD@HOST:PORT/DATABASE?schema=public"
    JWT_SECRET="your_jwt_secret_key"
    ```

4.  **Database Setup (Prisma):**
    ```bash
    # Generate Prisma Client
    npm run db:generate

    # Push schema changes to the database
    npm run db:push
    ```
    
5.  **Initialize Super Admin:**
    Run the seed script to create the initial Super Admin user. This allows you to log in to the frontend and start setting up organizations.
    ```bash
    npm run db:seed
    ```
    *(The default credentials will be printed in your console. Please change them upon first login.)*

6.  **Run the application:**
    ```bash
    # Development mode (with nodemon)
    npm run server

    # Production mode
    npm start
    ```

## 📜 Available Scripts

*   `npm start`: Starts the server using Node.
*   `npm run server`: Starts the server with Nodemon for development (auto-restarts on changes).
*   `npm run db:push`: Pushes the Prisma schema state to the database.
*   `npm run db:studio`: Opens Prisma Studio to view and edit data visually.
*   `npm run db:generate`: Generates the Prisma Client.
*   `npm run db:seed`: Initializes the database with the Super Admin user.
