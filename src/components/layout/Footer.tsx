export function Footer() {
  return (
    <footer className="border-t bg-gray-50 py-8">
      <div className="mx-auto max-w-7xl px-4 text-center text-sm text-gray-500">
        <p className="max-w-xl mx-auto">
          HomeAwayGear helps travelers find one trusted local provider for the
          gear they need &mdash; baby gear, beach gear, outdoor equipment, mobility
          items, and more.
        </p>
        <p className="mt-3">&copy; {new Date().getFullYear()} HomeAwayGear. All rights reserved.</p>
      </div>
    </footer>
  );
}
