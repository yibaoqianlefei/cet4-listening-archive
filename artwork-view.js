(() => {
  'use strict';
  function create({artwork,roomCamera,roomCanvas,roomScene,invalidate}){
    const T=window.THREE;
    const dialog=document.querySelector('#artwork-inspector');
    const canvas=document.querySelector('#artwork-canvas');
    const button=document.querySelector('#artwork-return');
    const change=document.querySelector('#artwork-change'),reset=document.querySelector('#artwork-reset');
    const fileInput=document.querySelector('#artwork-file'),status=document.querySelector('#artwork-status');
    const storageKey='cet-bedroom-artwork-image';
    const pictureMaterial=new T.MeshStandardMaterial({color:0xffffff,roughness:.86});
    const pictureName='Artwork custom print';
    const paper=artwork.getObjectByName('Wall art: Art paper');
    const pictureSize=paper.geometry.boundingBox.getSize(new T.Vector3());
    const picture=new T.Mesh(new T.PlaneGeometry(pictureSize.x-.014,pictureSize.y-.014),pictureMaterial);
    picture.name=pictureName;
    paper.geometry.boundingBox.getCenter(picture.position);
    picture.position.z=paper.geometry.boundingBox.max.z+.002;
    picture.visible=false;
    artwork.add(picture);
    let revision=0, messageTimer;

    function setPicture(source){
      pictureMaterial.map?.dispose();
      const texture=source?new T.CanvasTexture(source):null;
      if(texture){texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;}
      pictureMaterial.map=texture;
      pictureMaterial.needsUpdate=true;
      for(const root of [artwork,view.preview]){
        if(!root)continue;
        root.getObjectByName(pictureName).visible=Boolean(texture);
        for(const name of ['Art ochre field','Art charcoal disc'])root.getObjectByName('Wall art: '+name).visible=!texture;
      }
      reset.hidden=!texture;
      view.draw();
      invalidate();
    }
    function message(text,expires=false){
      clearTimeout(messageTimer);
      status.textContent=text;
      if(expires)messageTimer=setTimeout(()=>{status.textContent='';},2400);
    }
    async function decode(url){
      const image=new Image();
      image.src=url;
      await image.decode();
      return image;
    }
    function printImage(image,fit){
      const print=document.createElement('canvas');
      print.height=1280;
      print.width=Math.round(print.height*(pictureSize.x-.014)/(pictureSize.y-.014));
      const ctx=print.getContext('2d',{alpha:false});
      ctx.fillStyle='#f3eddf';ctx.fillRect(0,0,print.width,print.height);
      const scale=fit?Math.min(print.width/image.naturalWidth,print.height/image.naturalHeight):print.height/image.naturalHeight;
      const width=image.naturalWidth*scale,height=image.naturalHeight*scale;
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,(print.width-width)/2,(print.height-height)/2,width,height);
      return print;
    }
    async function restorePicture(){
      try{
        const saved=localStorage.getItem(storageKey);
        if(!saved?.startsWith('data:image/jpeg;base64,'))return;
        const image=await decode(saved);
        if(!revision)setPicture(printImage(image,false));
      }catch{ /* An unavailable or invalid saved image leaves the default print visible. */ }
    }
    async function selectPicture(){
      const file=fileInput.files?.[0];
      fileInput.value='';
      if(!file)return;
      const job=++revision;
      message('正在读取图片…');
      const url=URL.createObjectURL(file);
      try{
        const image=await decode(url);
        if(job!==revision)return;
        const print=printImage(image,true);
        setPicture(print);
        try{
          localStorage.setItem(storageKey,print.toDataURL('image/jpeg',.89));
          message('图片已保存',true);
        }catch{message('当前画面已更换，浏览器未能保存。');}
      }catch{
        if(job===revision)message('这张图片无法读取，请选择可打开的图片。');
      }finally{URL.revokeObjectURL(url);}
    }
    function resetPicture(){
      ++revision;
      setPicture(null);
      try{
        localStorage.removeItem(storageKey);
        message('已恢复默认画作',true);
      }catch{message('本次已恢复，浏览器未能保存。');}
    }

    const view=window.CET_OBJECT_INSPECTOR.create({
      object:artwork,dialog,canvas,button,roomCamera,roomCanvas,roomScene,invalidate,
      viewPose:()=>({pitch:.13,yaw:-.22})
    });
    change.addEventListener('click',()=>fileInput.click());
    fileInput.addEventListener('change',selectPicture);
    reset.addEventListener('click',resetPicture);
    restorePicture();
    return view;
  }
  window.CET_ARTWORK_VIEW={create};
})();
