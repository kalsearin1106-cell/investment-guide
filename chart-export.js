// An SVG image cannot inherit page styles or CSS variables after serialization.
export function prepareSvgExport(svg,readStyle=getComputedStyle){
  const copy=svg.cloneNode(true);
  const originals=[svg,...svg.querySelectorAll('*')],clones=[copy,...copy.querySelectorAll('*')];
  const properties=['fill','fill-opacity','stroke','stroke-width','stroke-opacity','stroke-dasharray','stroke-linecap','stroke-linejoin','paint-order','opacity','font-family','font-size','font-weight','text-anchor','dominant-baseline','display','visibility'];
  originals.forEach((node,index)=>{
    const style=readStyle(node);
    for(const property of properties){
      let value=style.getPropertyValue(property);
      if(!value)continue;
      // Local paint servers must refer to the copied SVG, not the live page URL.
      value=value.replace(/url\(["']?[^)"']*#([^)'"\s]+)["']?\)/g,'url(#$1)');
      clones[index].style.setProperty(property,value);
    }
  });
  copy.setAttribute('xmlns','http://www.w3.org/2000/svg');
  return copy;
}
