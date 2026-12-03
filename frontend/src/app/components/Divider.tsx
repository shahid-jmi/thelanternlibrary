export default function Divider() {
  return (
    <div className="mx-auto my-6 flex max-w-6xl items-center justify-center px-4 sm:my-12">
      <div className="h-px flex-1 bg-gradient-to-r from-transparent via-gold/60 to-gold/60" />
      <div className="mx-3 h-1 w-1 rotate-45 bg-gold" />
      <div className="mx-2 h-2.5 w-2.5 rotate-45 border border-gold bg-gold/25" />
      <div className="mx-3 h-1 w-1 rotate-45 bg-gold" />
      <div className="h-px flex-1 bg-gradient-to-l from-transparent via-gold/60 to-gold/60" />
    </div>
  );
}
