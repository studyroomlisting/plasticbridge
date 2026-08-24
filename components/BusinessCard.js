import Link from 'next/link'
export const CATS = {
  recycler:{label:'Plastic Recycler',color:'#1D9E75'},
  mould:{label:'Mould Maker',color:'#2D6A4F'},
  supplier:{label:'Raw Material Supplier',color:'#D4A843'},
  '3dprint':{label:'3D Printing',color:'#534AB7'},
  waste:{label:'Waste Collector',color:'#A32D2D'},
  manufacturer:{label:'Manufacturer',color:'#185FA5'}
}
export function initials(name) {
  return name.split(' ').filter(w=>w.length>2).slice(0,2).map(w=>w[0]).join('').toUpperCase().slice(0,2)||name.slice(0,2).toUpperCase()
}
export default function BusinessCard({ business, onShortlist, isShortlisted }) {
  const c = CATS[business.category]||CATS.manufacturer
  return (
    <div style={{background:'#fff',border:`${business.featured?'1.5px':'1px'} solid ${business.featured?'#D4A843':'#E2EAE2'}`,borderRadius:14,padding:'1.1rem',transition:'all .2s',position:'relative'}}
      onMouseEnter={e=>{e.currentTarget.style.boxShadow='0 6px 24px rgba(27,67,50,.1)';e.currentTarget.style.transform='translateY(-2px)'}}
      onMouseLeave={e=>{e.currentTarget.style.boxShadow='';e.currentTarget.style.transform=''}}>
      {business.featured&&<div style={{position:'absolute',top:-9,right:14,background:'#D4A843',color:'#1A1A1A',fontSize:10,fontWeight:700,padding:'2px 10px',borderRadius:10,textTransform:'uppercase'}}>⭐ Featured</div>}
      <div style={{display:'flex',gap:12,marginBottom:'.65rem'}}>
        <div style={{width:48,height:48,borderRadius:10,background:c.color,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'Syne,sans-serif',fontWeight:800,fontSize:17,color:'#fff',flexShrink:0}}>{initials(business.name)}</div>
        <div>
          <div style={{fontSize:15,fontWeight:600,marginBottom:2}}>{business.name}</div>
          <span style={{display:'inline-block',fontSize:10.5,fontWeight:600,letterSpacing:'.05em',textTransform:'uppercase',padding:'2px 8px',borderRadius:6,background:`${c.color}18`,color:c.color}}>{c.label}</span>
          <div style={{fontSize:12.5,color:'#888',marginTop:4,display:'flex',alignItems:'center',gap:4}}><i className="ti ti-map-pin" style={{fontSize:12}}/>{business.location}</div>
        </div>
      </div>
      {business.match&&<div style={{display:'flex',alignItems:'center',gap:6,fontSize:11.5,color:'#2D6A4F',fontWeight:600,marginBottom:6}}><i className="ti ti-sparkles" style={{fontSize:13}}/>AI match: {business.match}%<div style={{flex:1,height:4,background:'#EAEFEA',borderRadius:2,maxWidth:70}}><div style={{width:`${business.match}%`,height:'100%',borderRadius:2,background:'#2D6A4F'}}/></div></div>}
      <div style={{fontSize:12.5,color:'#666',lineHeight:1.55,marginBottom:8}}>{(business.description||'').slice(0,110)}{(business.description||'').length>110?'...':''}</div>
      <div style={{display:'flex',flexWrap:'wrap',gap:5,marginBottom:10}}>{(business.tags||[]).slice(0,4).map(t=><span key={t} style={{fontSize:11,background:'#F4F7F4',color:'#3A4A3A',padding:'3px 9px',borderRadius:6,fontWeight:500}}>{t}</span>)}</div>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',paddingTop:'.65rem',borderTop:'1px solid #F0F2F0'}}>
        <div><span style={{fontSize:13,color:'#D4A843'}}>{'★'.repeat(Math.round(business.rating||0))}{'☆'.repeat(5-Math.round(business.rating||0))}</span><span style={{fontSize:11.5,color:'#999',marginLeft:4}}>{(business.rating||0).toFixed(1)} ({business.review_count||0})</span></div>
        <div style={{display:'flex',gap:6}}>
          {onShortlist&&<button onClick={e=>{e.preventDefault();onShortlist(business.id)}} style={{background:'transparent',border:'1px solid #D0DEDA',borderRadius:8,padding:'5px 10px',fontSize:13,color:isShortlisted?'#D4A843':'#888'}}><i className={`ti ti-heart${isShortlisted?'-filled':''}`}/></button>}
          <Link href={`/business/${business.slug||business.id}`}><button style={{fontSize:12.5,fontWeight:600,color:'#1B4332',background:'#EAF3DE',border:'none',borderRadius:8,padding:'6px 14px'}}>View Profile</button></Link>
        </div>
      </div>
    </div>
  )
}
