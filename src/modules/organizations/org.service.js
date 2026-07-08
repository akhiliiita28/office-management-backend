import prisma from '../../config/db.js';
import bcrypt from 'bcrypt';

// 1. Get All Organizations (with their user and department counts)
export const getAllOrgs = async () => {
  return await prisma.organization.findMany({
    orderBy: { created_at: 'desc' },
    include: {
      _count: {
        select: { users: true, departments: true, requests: true }
      }
    }
  });
};

// 2. Create Organization & Initial Admin User (Transaction)
export const createOrgWithAdmin = async (data, creatorId) => {
  const { name, industry, email, adminFirstName, adminLastName, adminEmail, adminPassword } = data;
  
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const hashedPassword = await bcrypt.hash(adminPassword, 10);
  const orgAdminRole = await prisma.systemRole.findUnique({ where: { code: 'ORG_ADMIN' } });

  if (!orgAdminRole) throw new Error("ORG_ADMIN system role not found. Did you run the seed script?");

  // Transaction ensures if the user creation fails, the org creation rolls back (no ghost orgs)
  return await prisma.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: { 
        name, 
        slug, 
        subscription_plan: 'Enterprise', 
        created_by_user_id: creatorId 
      }
    });

    await tx.user.create({
      data: {
        email: adminEmail,
        password_hash: hashedPassword,
        first_name: adminFirstName,
        last_name: adminLastName,
        user_type: 'ORG_USER',
        organization_id: org.id,
        employee_profile: { 
          create: { organization_id: org.id, employee_code: 'ADMIN-001', designation: 'Primary Administrator' } 
        },
        assigned_system_roles: { 
          create: { system_role_id: orgAdminRole.id, organization_id: org.id } 
        }
      }
    });

    return org;
  });
};

// 3. Get All Organization Admins (For the Admins Page)
export const getOrgAdmins = async () => {
  // Find all users who hold the 'ORG_ADMIN' role
  return await prisma.user.findMany({
    where: {
      assigned_system_roles: {
        some: {
          system_role: { code: 'ORG_ADMIN' }
        }
      }
    },
    include: {
      organization: {
        select: { name: true, is_active: true }
      }
    },
    orderBy: { created_at: 'desc' }
  });
};