// Script to seed holidays via API endpoint
// Usage: npm run seed:holidays

import axios from 'axios'

const API_URL = process.env.API_URL || 'http://localhost:3000'
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '123456' // Temporary static token

async function seedHolidays() {
  try {
    console.log('🌙 Seeding Iranian holidays...')
    console.log(`   API: ${API_URL}/api/admin/holidays/seed`)
    
    const response = await axios.post(
      `${API_URL}/api/admin/holidays/seed`,
      {},
      {
        headers: {
          'Authorization': `Bearer ${ADMIN_TOKEN}`,
          'Content-Type': 'application/json',
        },
      }
    )

    const data = response.data
    
    if (response.status === 200) {
      console.log('✅ Success:', data.message)
      console.log(`   Seeded ${data.count} holidays`)
      console.log('   Holidays are now available at: /api/site-content/holidays')
    } else {
      console.error('❌ Error:', data.error)
      process.exit(1)
    }
  } catch (error: any) {
    if (error.response) {
      console.error('❌ API Error:', error.response.data?.error || error.response.statusText)
      console.error('   Status:', error.response.status)
    } else if (error.request) {
      console.error('❌ Failed to connect to server')
      console.error('   Make sure your Next.js server is running (npm run dev)')
      console.error('   URL:', `${API_URL}/api/admin/holidays/seed`)
    } else {
      console.error('❌ Error:', error.message)
    }
    process.exit(1)
  }
}

seedHolidays()
