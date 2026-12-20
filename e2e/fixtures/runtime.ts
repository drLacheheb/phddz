export const tanstack = process.env.STUDENT_RUNTIME === 'tanstack'
export const apiPort = tanstack ? '4101' : '4100'
export const adminPort = tanstack ? '4174' : '4173'
export const studentPort = tanstack ? '4323' : '4322'
