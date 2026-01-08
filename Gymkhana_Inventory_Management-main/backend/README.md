# Sports Inventory Management - Backend API

Backend API for the KLE Tech Gymkhana Sports Inventory Management System.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Configure environment variables in `.env`:
```
MONGODB_URI=your_mongodb_connection_string
DB_NAME=sports-inventory
PORT=5000
```

3. Start the server:
```bash
npm start
```

For development with auto-reload:
```bash
npm run dev
```

## API Endpoints

### Health Check
- `GET /api/health` - Check API status

### Inventory
- `GET /api/inventory/equipments` - Get all main inventory equipments
- `GET /api/inventory/used` - Get all used equipments (issue counter)
- `GET /api/inventory/equipments/:id` - Get equipment by ID
- `POST /api/inventory/equipments` - Add new equipment
- `PUT /api/inventory/equipments/:id` - Update equipment
- `DELETE /api/inventory/equipments/:id` - Delete equipment
- `PATCH /api/inventory/equipments/:id/quantity` - Update equipment quantity

### Issued Equipment
- `GET /api/issued` - Get all issued equipments
- `GET /api/issued/:id` - Get issued equipment by ID
- `POST /api/issued` - Create new issue record
- `PUT /api/issued/:id` - Update issued equipment
- `DELETE /api/issued/:id` - Delete issued equipment record
- `GET /api/issued/status/overdue` - Get overdue equipments

### Damaged Equipment
- `GET /api/damaged` - Get all damaged equipments
- `GET /api/damaged/:id` - Get damaged equipment by ID
- `POST /api/damaged` - Add damaged equipment
- `PUT /api/damaged/:id` - Update damaged equipment
- `DELETE /api/damaged/:id` - Delete damaged equipment

### Requests
- `GET /api/requests/equipment` - Get all equipment requests
- `GET /api/requests/used-inventory` - Get used inventory requests
- `GET /api/requests/student` - Get student requests
- `POST /api/requests/equipment` - Create equipment request
- `POST /api/requests/used-inventory` - Create used inventory request
- `POST /api/requests/student` - Create student request
- `PATCH /api/requests/:type/:id/status` - Update request status (type: equipment|used-inventory|student)
- `DELETE /api/requests/:type/:id` - Delete request

### Students
- `GET /api/students` - Get all students
- `GET /api/students/:regNumber` - Get student by registration number
- `POST /api/students` - Add new student
- `PUT /api/students/:regNumber` - Update student
- `DELETE /api/students/:regNumber` - Delete student

### Logs
- `GET /api/logs` - Get all logs
- `GET /api/logs/filter?type=&startDate=&endDate=` - Get filtered logs
- `POST /api/logs` - Add new log
- `DELETE /api/logs/:id` - Delete log
- `DELETE /api/logs/all/clear` - Clear all logs

### Feedback
- `GET /api/feedback/selection` - Get all selection feedback
- `GET /api/feedback/selection/:id` - Get feedback by ID
- `POST /api/feedback/selection` - Add selection feedback
- `DELETE /api/feedback/selection/:id` - Delete feedback

## Database Collections

The API uses the following MongoDB collections:
- `inventory` - Main and used equipment inventory
- `issuedEquipments` - Records of issued equipment
- `damagedEquipments` - Damaged equipment records
- `equipmentRequests` - Equipment procurement requests
- `usedInventoryRequests` - Requests to move equipment to issue counter
- `studentRequests` - Student equipment requests
- `students` - Student information
- `logs` - System activity logs
- `selectionFeedback` - Student sport selection feedback

## Error Handling

All endpoints return appropriate HTTP status codes:
- `200` - Success
- `201` - Created
- `404` - Not Found
- `500` - Internal Server Error

Error responses follow this format:
```json
{
  "error": "Error message"
}
```
