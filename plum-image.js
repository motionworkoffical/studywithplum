async function plumImageData(file, avatar) {
  if (file.size > 24 * 1024 * 1024) throw Error('Choose an image under 24 MB.')
  const data = await new Promise((resolve,reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
  const image = new Image()
  await new Promise((resolve,reject) => {
    image.onload = resolve
    image.onerror = () => reject(Error('This image could not be opened. Try a JPG or PNG.'))
    image.src = data
  })
  const {naturalWidth:w,naturalHeight:h} = image
  const square = Math.min(w,h)
  const scale = Math.min(1,1600/Math.max(w,h))
  const canvas = document.createElement('canvas')
  canvas.width = avatar ? 256 : Math.max(1,Math.round(w*scale))
  canvas.height = avatar ? 256 : Math.max(1,Math.round(h*scale))
  const ctx = canvas.getContext('2d')
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,canvas.width,canvas.height)
  if (avatar) ctx.drawImage(image,(w-square)/2,(h-square)/2,square,square,0,0,256,256)
  else ctx.drawImage(image,0,0,canvas.width,canvas.height)
  return canvas.toDataURL('image/jpeg',avatar ? 0.88 : 0.84)
}
