# Database Setup Instructions

## Prerequisites

1. **Install PostgreSQL**
   - Windows: Download from https://www.postgresql.org/download/windows/
   - macOS: `brew install postgresql`
   - Linux: `sudo apt-get install postgresql postgresql-contrib`

2. **Start PostgreSQL service**
   - Windows: PostgreSQL should start automatically after installation
   - macOS: `brew services start postgresql`
   - Linux: `sudo systemctl start postgresql`

## Database Setup

1. **Create database and user**
   ```sql
   -- Connect to PostgreSQL as superuser
   psql -U postgres
   
   -- Create database
   CREATE DATABASE bookmark_manager;
   
   -- Create user (optional, you can use postgres user)
   CREATE USER bookmark_user WITH PASSWORD 'your_password';
   
   -- Grant privileges
   GRANT ALL PRIVILEGES ON DATABASE bookmark_manager TO bookmark_user;
   
   -- Exit psql
   \q
   ```

2. **Configure environment variables**
   ```bash
   # Copy the example environment file
   cp .env.example .env
   
   # Edit .env file with your database credentials
   # Example for local PostgreSQL:
   DATABASE_URL="postgresql://postgres:password@localhost:5432/bookmark_manager"
   # Or with custom user:
   DATABASE_URL="postgresql://bookmark_user:your_password@localhost:5432/bookmark_manager"
   ```

3. **Run database migrations**
   ```bash
   # Generate Prisma client
   npm run db:generate
   
   # Apply migrations
   npm run db:migrate
   
   # Seed the database with sample data
   npm run db:seed
   ```

4. **Verify setup**
   ```bash
   # Open Prisma Studio to view data
   npm run db:studio
   ```

## Alternative: Using Docker

If you prefer to use Docker for PostgreSQL:

1. **Create docker-compose.yml**
   ```yaml
   version: '3.8'
   services:
     postgres:
       image: postgres:15
       environment:
         POSTGRES_DB: bookmark_manager
         POSTGRES_USER: postgres
         POSTGRES_PASSWORD: password
       ports:
         - "5432:5432"
       volumes:
         - postgres_data:/var/lib/postgresql/data
   
   volumes:
     postgres_data:
   ```

2. **Start PostgreSQL with Docker**
   ```bash
   docker-compose up -d
   ```

3. **Use this DATABASE_URL in .env**
   ```
   DATABASE_URL="postgresql://postgres:password@localhost:5432/bookmark_manager"
   ```

## Troubleshooting

- **Connection refused**: Make sure PostgreSQL is running
- **Authentication failed**: Check username/password in DATABASE_URL
- **Database does not exist**: Create the database first using psql
- **Permission denied**: Make sure the user has proper privileges