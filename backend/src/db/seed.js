const bcrypt = require("bcryptjs");
const db = require("./index");

async function seed() {
  const adminEmail = "admin@society.com";
  const residentEmail = "resident@society.com";

  const existingAdmin = db.prepare("SELECT id FROM users WHERE email = ?").get(adminEmail);
  if (!existingAdmin) {
    const hash = await bcrypt.hash("Admin@123", 10);
    db.prepare(
      "INSERT INTO users (name, email, password_hash, role, flat_number) VALUES (?, ?, ?, 'admin', NULL)"
    ).run("Society Admin", adminEmail, hash);
    console.log(`Created admin user: ${adminEmail} / Admin@123`);
  } else {
    console.log("Admin user already exists, skipping.");
  }

  const existingResident = db.prepare("SELECT id FROM users WHERE email = ?").get(residentEmail);
  if (!existingResident) {
    const hash = await bcrypt.hash("Resident@123", 10);
    db.prepare(
      "INSERT INTO users (name, email, password_hash, role, flat_number) VALUES (?, ?, ?, 'resident', ?)"
    ).run("Demo Resident", residentEmail, hash, "A-101");
    console.log(`Created resident user: ${residentEmail} / Resident@123`);
  } else {
    console.log("Demo resident already exists, skipping.");
  }

  console.log("Seeding complete.");
}

seed().then(() => process.exit(0));
