import { useEffect, useState } from 'react';
import { useCarStore } from '@/state/carStore';
import { isDevMode } from '@/state/devMode';
import { haversineMeters } from '@/game/geo';
import { loadStreetViewGrid, nearestStreetView, type StreetViewPoint } from '@/game/streetview';

export function NeighborhoodInfo({places}: {places:any[]}) {
  const [label,setLabel]=useState('Padmanabhanagar · ಪದ್ಮನಾಭನಗರ');
  const [panorama,setPanorama]=useState<StreetViewPoint|null>(null);
  useEffect(()=>{
    let active=true, points:StreetViewPoint[]=[];
    loadStreetViewGrid().then(rows=>{if(active)points=rows;}).catch(()=>{});
    const update=()=>{
      const {lat,lng}=useCarStore.getState().playerCoords;
      let nearest:any=null, distance=150;
      for(const p of places){
        const d=haversineMeters(lat,lng,Number(p.lat),Number(p.lng));
        if(d<distance && p.display_name){distance=d;nearest=p;}
      }
      setLabel(nearest?`${nearest.display_name_kn || nearest.display_name} · ${Math.round(distance)} m`:'Padmanabhanagar · ಪದ್ಮನಾಭನಗರ');
      const pano=nearestStreetView(points,lat,lng);
      setPanorama(pano&&haversineMeters(lat,lng,pano.lat,pano.lng)<300?pano:null);
    };
    update();const timer=setInterval(update,1500);
    return ()=>{active=false;clearInterval(timer);};
  },[places]);
  if(!isDevMode())return <small style={{position:'absolute',right:10,bottom:6,fontSize:10,color:'#fff',opacity:.55,textShadow:'0 1px 2px #000',zIndex:20,pointerEvents:'none'}}>© OpenStreetMap contributors · Open-Meteo / Copernicus DEM</small>;
  return <aside aria-label="Neighborhood" style={{position:'absolute',right:12,bottom:150,maxWidth:240,padding:'10px 12px',background:'rgba(15,23,42,.8)',borderRadius:8,color:'#f8fafc',fontSize:12,zIndex:20,pointerEvents:'auto'}}>
    <div>{label}</div>
    {panorama&&<a style={{color:'#7dd3fc'}} href={`https://www.google.com/maps/@?api=1&map_action=pano&pano=${encodeURIComponent(panorama.pano_id)}`} target="_blank" rel="noopener noreferrer">View this area in Google Street View ↗</a>}
    <div style={{fontSize:9,opacity:.7,marginTop:5}}>© OpenStreetMap contributors · Open-Meteo / Copernicus DEM</div>
  </aside>;
}
