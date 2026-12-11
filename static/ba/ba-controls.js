/* Optional integer quantity control. Retains the native number input/keyboard.
   Range and business meaning belong to the target product, not this renderer. */
(() => {
  'use strict';
  const instances=new WeakMap();
  function installStepper(root){
    if(instances.has(root))return instances.get(root);
    const input=root.querySelector('input[type=number]'),message=root.querySelector('[data-stepper-message]');
    if(!input)throw new Error('BA stepper requires a native number input.');
    const buttons=[...root.querySelectorAll('[data-stepper-action]')];
    const limits=()=>{
      const min=Number(input.min),max=Number(input.max);
      if(input.min===''||input.max===''||!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min>max||input.step!=='1')throw new Error('BA stepper requires explicit safe integer min/max and step=1.');
      return{min,max};
    };
    let last=limits().min;
    function state(){const {min,max}=limits(),value=input.valueAsNumber,valid=Number.isSafeInteger(value)&&value>=min&&value<=max;return{min,max,value,valid,disabled:input.matches(':disabled')};}
    function refresh(){
      const s=state();if(s.valid)last=s.value;
      if(s.valid)input.removeAttribute('aria-invalid');else input.setAttribute('aria-invalid','true');
      if(message){message.textContent=s.valid?`范围 ${s.min}–${s.max}`:`请输入 ${s.min}–${s.max} 之间的整数`;message.dataset.invalid=String(!s.valid);}
      buttons.forEach(b=>{const action=b.dataset.stepperAction;b.disabled=s.disabled||(action==='minus'||action==='plus')&&!s.valid||(action==='min'||action==='minus')&&s.valid&&s.value<=s.min||(action==='max'||action==='plus')&&s.valid&&s.value>=s.max;});
      return s;
    }
    function setValue(value){input.value=String(value);input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));}
    function click(event){const b=event.target.closest('[data-stepper-action]');if(!b||!root.contains(b)||b.disabled)return;const s=state();let value=s.value;
      switch(b.dataset.stepperAction){case'min':value=s.min;break;case'max':value=s.max;break;case'minus':value-=1;break;case'plus':value+=1;break;default:return;}
      setValue(Math.min(s.max,Math.max(s.min,value)));
    }
    function commit(){const s=state();if(s.valid||s.disabled)return;const raw=Number.isFinite(s.value)?Math.round(s.value):last;setValue(Math.min(s.max,Math.max(s.min,raw)));}
    root.addEventListener('click',click);input.addEventListener('input',refresh);input.addEventListener('change',refresh);input.addEventListener('blur',commit);refresh();
    const api={refresh,destroy(){root.removeEventListener('click',click);input.removeEventListener('input',refresh);input.removeEventListener('change',refresh);input.removeEventListener('blur',commit);instances.delete(root);}};
    instances.set(root,api);return api;
  }
  window.BAControls={installStepper};
  function auto(){document.querySelectorAll('[data-ba-stepper]').forEach(installStepper);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',auto,{once:true});else auto();
})();
