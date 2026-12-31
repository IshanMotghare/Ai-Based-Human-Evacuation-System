import { NextResponse } from "next/server"
import { registeredUsers } from "@/lib/user-store"
import { hasAdminSession } from "@/lib/security-config"

// Vikramsheela Campus rooms across Ground, 1st, and 2nd floors
const ZONES = [
  "VS008", "VS007", "VS006", "VS005", "VS004",
  "LAB 1", "LAB 2", "LAB 3", "HOD OFFICE", "STAFFROOM",
  "VS108", "VS107", "VS106", "VS105", "VS104",
  "LAB 1 (F1)", "LAB 2 (F1)", "LAB 3 (F1)", "HOD OFFICE (F1)", "STAFFROOM (F1)",
  "VS208", "VS207", "VS206", "VS205", "VS204",
  "LAB 1 (F2)", "LAB 2 (F2)", "LAB 3 (F2)", "HOD OFFICE (F2)", "STAFFROOM (F2)",
]

const DEMO_NAMES = [
  "Aarav Shah", "Priya Mehta", "Ravi Kumar", "Sneha Patel", "Arjun Singh",
  "Kavya Nair", "Rohit Verma", "Ananya Iyer", "Vikram Gupta", "Deepika Rao",
  "Aditya Joshi", "Pooja Sharma", "Siddharth Reddy", "Meera Pillai", "Karan Malhotra",
  "Divya Saxena", "Nikhil Chopra", "Shreya Agarwal", "Amit Tiwari", "Anjali Desai",
  "Rahul Das", "Neha Bhatt", "Suresh Nambiar", "Sunita Choudhury", "Varun Kapoor",
  "Poonam Singh", "Manish Yadav", "Priyanka Ghosh", "Sanjay Bose", "Lakshmi Menon",
  "Gaurav Pandey", "Isha Kulkarni", "Rajesh Srivastava", "Tanvi More", "Sachin Naik",
  "Alisha Fernandes", "Mohit Mishra", "Payal Shukla", "Ashish Dixit", "Rekha Bansal",
  "Firoz Ansari", "Nandita Roy", "Himanshu Dubey", "Swati Lal", "Naveen Pillai",
  "Gurpreet Kaur", "Ritesh Mahajan", "Shalini Jain", "Tarun Sinha", "Vandana Seth",
  "Akash Thakur", "Pallavi Dubey", "Dinesh Chandra", "Radha Krishnan", "Sunil Garg",
  "Babita Chauhan", "Ranjit Singh", "Madhuri Vyas", "Pranav Rathore", "Kasturi Rao",
  "Ajay Solanki", "Chandni Khanna", "Devesh Rawat", "Rani Biswas", "Praveen Murthy",
  "Eesha Deshpande", "Ankit Tripathi", "Smita Hegde", "Jatin Bajaj", "Arpita Sen",
  "Lalit Aggarwal", "Chhaya Marathe", "Pravesh Misra", "Suman Yadav", "Arun Kumar",
  "Sharmila Chatterjee", "Parth Zaveri", "Nalini Subramanian", "Tejal Gokhale", "Vinay Shrivastava",
  "Anuradha Nair", "Harsh Gupta", "Varsha Kulkarni", "Kiran Bhatt", "Satish Rawat",
  "Anu Sood", "Bhushan Thakkar", "Jyoti Pandya", "Dilip Nadar", "Geetha Rajan",
  "Vivek Khanna", "Prabha Tilak", "Sandeep Rao", "Meenakshi Iyer", "Rajini Murali",
  "Arvind Bhat", "Sunilkumar Joshi", "Harsha Hegde", "Preethi Venkat", "Veena Krishnamurthy"
]

// POST /api/users/demo-seed — seeds 100 demo users
export async function POST(req: Request) {
  if (!hasAdminSession(req)) {
    return NextResponse.json({ error: "Admin authentication required" }, { status: 401 })
  }

  let count = 0
  for (let i = 0; i < 100; i++) {
    const name = DEMO_NAMES[i] ?? `Demo User ${i + 1}`
    const mobile = `+91 ${Math.floor(7000000000 + Math.random() * 2999999999)}`
    const zone = ZONES[Math.floor(Math.random() * ZONES.length)]
    const id = `demo_${i}_${Date.now()}`

    registeredUsers.set(id, {
      id,
      name,
      mobile,
      status: "inside",
      lastZone: zone,
      isDemo: true,  // flag so we can delete all demo users on demand
      lastPing: new Date().toISOString(),
    })
    count++
  }

  return NextResponse.json({ success: true, seeded: count })
}

// DELETE /api/users/demo-seed — removes all demo users
export async function DELETE(req: Request) {
  if (!hasAdminSession(req)) {
    return NextResponse.json({ error: "Admin authentication required" }, { status: 401 })
  }

  let removed = 0
  for (const [id, user] of registeredUsers.entries()) {
    if (user.isDemo) {
      registeredUsers.delete(id)
      removed++
    }
  }
  return NextResponse.json({ success: true, removed })
}
