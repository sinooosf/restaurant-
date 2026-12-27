// The dashboard shows the RedCat cat until the owner uploads their own logo.
export const brandLogo = (logo) => (logo === '/logo.png' ? '/redcat.png' : logo)

// "RedCat" with "Cat" in orange; any other restaurant name is shown as it is.
export function BrandName({ name }) {
  return name === 'RedCat' ? <>Red<span className="text-[#ff5838]">Cat</span></> : name
}
