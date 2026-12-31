export async function imageUpload(file: File) {
  if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw Error('Elige un JPG o PNG de hasta 5 MB.')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    if (img.width * img.height > 32000000) throw Error()
    return {
      src: await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = reject
        reader.readAsDataURL(file)
      }),
      name: file.name,
      size: file.size,
    }
  } catch {
    throw Error('No pudimos abrir la imagen. Prueba otra.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
