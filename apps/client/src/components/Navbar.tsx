"use client";

import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import SearchBar from "./SearchBar";
import { Bell, Home } from "lucide-react";
import ShoppingCartIcon from "./ShoppingCartIcon";
import ProfileButton from "./ProfileButton";
import { useAuth } from "@/lib/auth";

const Navbar = () => {
  const { user, isLoaded } = useAuth();

  return (
    <nav className="w-full flex items-center justify-between border-b border-gray-200 pb-4">
      {/* LEFT */}
      <Link href="/" className="flex items-center">
        <Image
          src="/logo.png"
          alt="Storefront"
          width={36}
          height={36}
          className="w-6 h-6 md:w-9 md:h-9"
        />
        <p className="hidden md:block text-md font-medium tracking-wider">
          STOREFRONT.
        </p>
      </Link>
      {/* RIGHT */}
      <div className="flex items-center gap-6">
        <Suspense fallback={null}>
          <SearchBar />
        </Suspense>
        <Link href="/">
          <Home className="w-4 h-4 text-gray-600" />
        </Link>
        <Bell className="w-4 h-4 text-gray-600" />
        <ShoppingCartIcon />
        {isLoaded &&
          (user ? (
            <ProfileButton />
          ) : (
            <Link
              href="/sign-in"
              className="text-sm font-medium px-3 py-1.5 rounded-md bg-gray-900 text-white hover:bg-gray-800 transition-colors"
            >
              Sign in
            </Link>
          ))}
      </div>
    </nav>
  );
};

export default Navbar;
