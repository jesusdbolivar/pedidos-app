import Link from 'next/link'

export function Footer() {
  const currentYear = new Date().getFullYear()

  return (
    <footer className="border-t bg-background/50">
      <div className="px-4 py-4 text-center">
        <p className="text-xs text-muted-foreground">
          Desarrollado por{' '}
          <Link
            href="https://www.linkedin.com/in/bolivarjesus/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary hover:underline"
          >
            Jesus Bolivar
          </Link>
          {' '} © {currentYear}
        </p>
      </div>
    </footer>
  )
}
