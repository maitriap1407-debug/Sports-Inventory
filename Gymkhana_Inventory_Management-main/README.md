# Sports Inventory Management System

A complete React + Tailwind CSS application for managing sports equipment inventory with a MongoDB backend.

## Features

✅ **Equipment Management** - Add, edit, delete, filter, and search sports equipment  
✅ **Issue Equipment** - Issue equipment to students with quantity tracking  
✅ **Track Issued Items** - View all currently issued equipment  
✅ **Transaction Logs** - Complete history with PDF export  
✅ **Responsive Design** - Works on mobile, tablet, and desktop  
✅ **Red & White Theme** - Clean, professional design  

## Tech Stack

- **React** - Frontend framework
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **React Router DOM** - Routing
- **React Hot Toast** - Notifications
- **Node.js** - Backend runtime
- **Express** - Web framework
- **MongoDB** - Database

## Installation

```bash
# Install frontend dependencies
npm install

# Install backend dependencies
cd backend && npm install

# Run development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Run backend server
cd backend && npm start

# Run migration for used equipment
cd backend && npm run migrate:used-equipment
```

## Usage

1. **Home** - View dashboard with statistics
2. **Equipments** - Manage all sports equipment
3. **Issue** - Issue equipment to students
4. **Issued** - View and return issued items
5. **Logs** - View complete transaction history

## Color Scheme

- Primary Red: `#B71C1C`
- Dark Red: `#8B0000`
- White backgrounds with clean shadows

## Data Storage

All data is stored in MongoDB database with separate collections:
- `inventory` - Main equipment inventory
- `usedInventory` - Used equipment inventory
- `issuedEquipments` - Currently issued items
- `logs` - Transaction history
- `students` - Student records

## Browser Support

Works on all modern browsers that support ES6+.

## License

MIT
