import { getServerAuth } from "@/lib/server-auth";

const TestPage = async () => {
  const { session } = await getServerAuth();

  return (
    <div className="my-8 space-y-2">
      <h1 className="text-xl font-semibold">Session Status</h1>
      {session ? (
        <div className="text-sm text-gray-700 space-y-1">
          <p>User ID: {session.userId}</p>
          <p>Username: {session.username}</p>
          <p>Email: {session.email}</p>
          <p>Role: {session.role}</p>
        </div>
      ) : (
        <p className="text-sm text-gray-500">Not signed in.</p>
      )}
    </div>
  );
};

export default TestPage;
