export function Footer() {
  return (
    <footer className="border-t bg-gray-50 py-8">
      <div className="mx-auto max-w-7xl px-4 text-center text-sm text-gray-500">
        <p>&copy; {new Date().getFullYear()} HomeAwayGear. All rights reserved.</p>
        <p className="mt-1">Rent outdoor gear from local providers at your travel destination.</p>
      </div>
    </footer>
  );
}
