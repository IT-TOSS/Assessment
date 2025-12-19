export default function Footer() {
  return (
    <footer className="mt-8 border-t border-zinc-200 bg-zinc-50">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-4 text-sm text-zinc-700 md:flex-row md:items-center md:justify-between md:px-6">
        <p className="font-medium text-zinc-900">
          Assessment Portal &copy; {new Date().getFullYear()}
        </p>
        <div className="flex flex-col gap-1 md:items-end text-xs text-zinc-600">
          <span>
            <strong>Address:</strong> XYZ
          </span>
          <span>
            <strong>Email:</strong> gmail.gmail.com
          </span>
          <span>
            <strong>Phone:</strong> 12345678
          </span>
        </div>
      </div>
    </footer>
  );
}


