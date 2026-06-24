/**
 * TEMPLATE, thin Next.js page. The pattern:
 *   - hooks from @yourorg/core/frontend → all logic, state, API calls
 *   - components from @yourorg/ui → purely presentational, props only
 *   - NO useState for backend data, NO fetch(), NO business logic here
 */
// 'use client';
// import { useUsers } from '@yourorg/core/frontend';
// import { UserList } from '@yourorg/ui';

export default function HomePage() {
  // const { users, isLoading } = useUsers();   // hook owns everything
  // return <UserList users={users} isLoading={isLoading} />;
  return <main>Replace with a presentational component fed by a core hook.</main>;
}
