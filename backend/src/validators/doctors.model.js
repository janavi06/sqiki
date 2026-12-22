import { z } from 'zod';
export const fields = [
  'doctorName',
  'hospital',
  'department',
  'speciality',
  'designation',
  'experienceYears',
  'workingAt',
  'expertise',
  'awards',
];
export const branchKeys = ['branchName', 'branchArea', 'city', 'state'];
export const choices = [...fields, ...branchKeys, 'course', 'institution', 'year'];
export const types = Object.fromEntries(choices.map((k) => [k, z.string().max(255).optional()]));
export const schema = z.object({
  ...types,
  q: z.string().max(150).default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.enum(fields).default('doctorName'),
  order: z.enum(['asc', 'desc']).default('asc'),
});
