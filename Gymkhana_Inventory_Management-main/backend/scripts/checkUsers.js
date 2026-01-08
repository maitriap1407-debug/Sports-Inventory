import { MongoClient } from 'mongodb';
import dotenv from 'dotenv';

dotenv.config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.DB_NAME;

async function checkUsers() {
  let client;
  
  try {
    client = new MongoClient(uri);
    await client.connect();
    const db = client.db(dbName);
    
    console.log('=== CHECKING USERS IN DATABASE ===\n');
    
    // Get all users
    const users = await db.collection('users').find({}).toArray();
    
    console.log(`Found ${users.length} users in the database:\n`);
    
    users.forEach((user, index) => {
      console.log(`${index + 1}. ${user.name} (${user.username || user.registrationNumber})`);
      console.log(`   Role: ${user.role}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   ID: ${user.id || user._id}`);
      if (user.username) {
        console.log(`   Username: ${user.username}`);
      }
      if (user.registrationNumber) {
        console.log(`   Registration Number: ${user.registrationNumber}`);
      }
      console.log('');
    });
    
    // Check specifically for managers
    const managers = users.filter(user => user.role === 'manager');
    console.log(`\n=== MANAGERS (${managers.length}) ===`);
    if (managers.length === 0) {
      console.log('No managers found in the database.');
      console.log('Please create a manager account through the admin panel.');
    } else {
      managers.forEach((manager, index) => {
        console.log(`${index + 1}. ${manager.name} - ${manager.username}`);
      });
    }
    
    // Check specifically for students
    const students = users.filter(user => user.role === 'student');
    console.log(`\n=== STUDENTS (${students.length}) ===`);
    if (students.length === 0) {
      console.log('No students found in the database.');
    } else {
      students.forEach((student, index) => {
        console.log(`${index + 1}. ${student.name} - ${student.registrationNumber}`);
      });
    }
    
  } catch (error) {
    console.error('Error checking users:', error);
  } finally {
    if (client) {
      await client.close();
    }
  }
}

// Run the check
checkUsers();