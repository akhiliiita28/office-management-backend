// import { PrismaClient } from '@prisma/client';

// const globalForPrisma = globalThis;

// const createUnavailablePrisma = (error) =>
//   new Proxy(
//     {},
//     {
//       get() {
//         throw new Error(
//           `Prisma is unavailable in this environment: ${error.message}`
//         );
//       },
//     }
//   );

// let prisma;

// try {
//   prisma = globalForPrisma.prisma || new PrismaClient();
// } catch (error) {
//   console.warn('Prisma client failed to initialize:', error.message);
//   prisma = createUnavailablePrisma(error);
// }

// if (process.env.NODE_ENV !== 'production') {
//   globalForPrisma.prisma = prisma;
// }

// export default prisma;

import { PrismaClient } from '@prisma/client';

// Create a single Prisma instance to be used across the entire app
const prisma = new PrismaClient();

export default prisma;