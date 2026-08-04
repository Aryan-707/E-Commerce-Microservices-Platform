"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

const Page = () => {
  const { signOut } = useAuth();
  const router = useRouter();

  return (
    <div className="flex flex-col items-center justify-center h-screen gap-4">
      <h1 className="text-xl font-semibold">You do not have admin access!</h1>
      <Button
        onClick={async () => {
          await signOut();
          router.push("/sign-in");
        }}
      >
        Sign out
      </Button>
    </div>
  );
};

export default Page;
