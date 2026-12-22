import { input, password } from '@inquirer/prompts';
import { z } from 'zod';
import { pool } from '../src/db/pool.js';
import { adminOnly } from '../src/config/env.js';
import { create } from '../src/repositories/adminAuth.repo.js';
import { hash } from '../src/lib/hash.js';
adminOnly();
try {
  const name = z
    .string()
    .trim()
    .min(1)
    .max(255)
    .parse(await input({ message: 'Full name' }));
  const email = z.email().parse((await input({ message: 'Email' })).trim().toLowerCase());
  const pass = await password({ message: 'Password (15+ characters)', mask: '*' });
  if (pass.length < 15 || pass.length > 256) throw Error('Invalid password length');
  await create(name, email, await hash(pass));
  console.log('Super admin created');
} finally {
  await pool.end();
}
