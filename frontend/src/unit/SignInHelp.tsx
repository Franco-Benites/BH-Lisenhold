export function SignInHelp() {
  const contact = import.meta.env.VITE_OWNER_WHATSAPP as string | undefined
  if (!contact || !/^[1-9]\d{6,14}$/.test(contact)) return null
  return <p><a href={`https://wa.me/${contact}`} target="_blank" rel="noopener noreferrer">Contact the owner for sign-in help</a></p>
}
