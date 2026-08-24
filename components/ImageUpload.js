import { useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
const ALLOWED = ['image/jpeg','image/png','image/webp','image/gif']
const MAX_MB = 5
export default function ImageUpload({ businessId, session, onUploaded }) {
  const [images, setImages] = useState([])
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const ref = useRef()
  async function handleFiles(e) {
    const files = Array.from(e.target.files||[])
    if(!files.length) return
    setError(''); setUploading(true)
    for(const file of files) {
      if(!ALLOWED.includes(file.type)){ setError(`${file.name}: only JPEG, PNG, WebP or GIF allowed`); continue }
      if(file.size>MAX_MB*1024*1024){ setError(`${file.name}: max ${MAX_MB}MB`); continue }
      try {
        const ext = file.name.split('.').pop()
        const path = `${businessId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
        const { error:upErr } = await supabase.storage.from('listing-images').upload(path, file, { contentType:file.type })
        if(upErr) throw new Error(upErr.message)
        const res = await fetch('/api/listing-images',{ method:'POST', headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`}, body:JSON.stringify({ businessId, storagePath:path, isPrimary:images.length===0, fileSize:file.size, mimeType:file.type }) })
        const data = await res.json()
        if(!res.ok) throw new Error(data.error)
        const { data:urlData } = supabase.storage.from('listing-images').getPublicUrl(path)
        setImages(prev=>[...prev,{ ...data.image, previewUrl:urlData.publicUrl }])
        if(onUploaded) onUploaded(data.image)
      } catch(e){ setError(`${file.name}: ${e.message}`) }
    }
    setUploading(false)
    if(ref.current) ref.current.value=''
  }
  async function remove(imageId) {
    if(!confirm('Remove this image?')) return
    try {
      const res = await fetch('/api/listing-images',{ method:'DELETE', headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`}, body:JSON.stringify({ imageId }) })
      if(!res.ok){ const d=await res.json(); throw new Error(d.error) }
      setImages(prev=>prev.filter(i=>i.id!==imageId))
    } catch(e){ setError(e.message) }
  }
  return (
    <div>
      {error&&<div style={{background:'#FCEBEB',borderRadius:8,padding:'10px 14px',color:'#A32D2D',fontSize:13,marginBottom:10,display:'flex',justifyContent:'space-between'}}>{error}<button onClick={()=>setError('')} style={{background:'none',border:'none',color:'#A32D2D',cursor:'pointer',fontSize:13}}>✕</button></div>}
      {images.length>0&&<div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(100px,1fr))',gap:8,marginBottom:12}}>
        {images.map(img=>(
          <div key={img.id} style={{position:'relative',borderRadius:8,overflow:'hidden',border:'1px solid #E2EAE2',aspectRatio:'1'}}>
            <img src={img.previewUrl} alt="" style={{width:'100%',height:'100%',objectFit:'cover'}}/>
            <button onClick={()=>remove(img.id)} style={{position:'absolute',top:4,right:4,background:'rgba(0,0,0,.55)',color:'#fff',border:'none',borderRadius:'50%',width:20,height:20,cursor:'pointer',fontSize:11,display:'flex',alignItems:'center',justifyContent:'center'}}>✕</button>
            {img.is_primary&&<div style={{position:'absolute',bottom:4,left:4,background:'#D4A843',color:'#1A1A1A',fontSize:9,fontWeight:700,padding:'1px 6px',borderRadius:4}}>PRIMARY</div>}
          </div>
        ))}
      </div>}
      <div onClick={()=>!uploading&&ref.current?.click()} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();if(!uploading){const dt=e.dataTransfer;if(dt.files.length)handleFiles({target:{files:dt.files}})}}}
        style={{border:'2px dashed #D0DEDA',borderRadius:10,padding:'1.5rem',textAlign:'center',cursor:uploading?'default':'pointer',background:'#FAFCFA'}}>
        {uploading
          ? <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:8,color:'#888',fontSize:13.5}}><i className="ti ti-loader-2" style={{fontSize:20,animation:'spin 1s linear infinite'}}/>Uploading...</div>
          : <><i className="ti ti-cloud-upload" style={{fontSize:28,color:'#C0CCC0',display:'block',marginBottom:8}}/><div style={{fontSize:13.5,fontWeight:500,color:'#3A4A3A'}}>Click or drag to upload</div><div style={{fontSize:12,color:'#999',marginTop:4}}>JPEG, PNG, WebP, GIF · Max {MAX_MB}MB</div></>}
      </div>
      <input ref={ref} type="file" multiple accept=".jpg,.jpeg,.png,.webp,.gif" onChange={handleFiles} style={{display:'none'}}/>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
    </div>
  )
}
