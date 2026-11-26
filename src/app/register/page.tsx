import { redirect } from 'next/navigation';

/** Dedicated register entry — always opens the registration form. */
export default function RegisterPage() {
  redirect('/login?register=true');
}
