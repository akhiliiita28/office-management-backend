import jwt from 'jsonwebtoken';

export const generateToken = (payload) => {
  return jwt.sign(
    payload, 
    process.env.JWT_SECRET || 'fallback_secret_for_development', 
    { expiresIn: '1d' } // Token expires in 1 day
  );
};