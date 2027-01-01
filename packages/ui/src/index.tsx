'use client';
import React, { useState } from 'react';
import { type FontVariant, type TypeStyle, parseVariant, typeRanges } from '@font-tastic/core';

interface Props {
  font: string;
  value: TypeStyle;
  onChange: (style: TypeStyle) => void;
  onImport: (variant: FontVariant) => void;
  lang?: 'en' | 'es';
  showLineHeight?: boolean;
}

// The page may not reset the look of its buttons
const bare: React.CSSProperties = { border:0, font:'inherit', cursor:'pointer' };
const textButton: React.CSSProperties = { ...bare, padding:0, background:'transparent', color:'inherit' };

export function VariantControls({ font, value, onChange, onImport, lang, showLineHeight = true }: Props) {
  const es = lang === 'es';
  const [message, setMessage] = useState('');
  const labels = es
    ? { stroke:'Contorno', weight:'Grosor', letterSpacing:'Letras', wordSpacing:'Palabras', width:'Anchura', slant:'Inclinación', lineHeight:'Interlineado' }
    : { stroke:'Stroke', weight:'Weight', letterSpacing:'Letters', wordSpacing:'Words', width:'Width', slant:'Slant', lineHeight:'Line height' };
  const toggle = (key: 'italic' | 'strike' | 'underline' | 'weight', label: string, icon: React.ReactNode) => {
    const active = key === 'weight' ? (value.weight ?? 0) >= 700 : !!value[key];
    return <button key={key} type="button" aria-label={label} title={label} aria-pressed={active}
      style={{ ...bare, background: active ? 'var(--ft-accent, #3b82f6)' : '#29292f', color: active ? 'var(--ft-on-accent, #fff)' : '#fff', borderRadius: 7, padding: '6px 12px' }}
      onClick={() => {
        const next = { ...value };
        if (active) delete next[key];
        else if (key === 'weight') next.weight = 900;
        else next[key] = true;
        onChange(next);
      }}>{icon}</button>;
  };
  function save() {
    if (!font.trim()) return setMessage(es ? 'Elige antes una fuente.' : 'Choose a font first.');
    const name = window.prompt(es ? 'Nombre de la variante' : 'Variant name', font);
    if (name === null) return;
    const variant = parseVariant({ version: 1, name, font, format: value });
    if (!variant) return setMessage(es ? 'Usa un nombre de hasta 48 caracteres.' : 'Use a name up to 48 characters.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(variant, null, 2)], { type:'application/json' }));
    link.download = variant.name.replace(/[^\p{L}\p{N} _.-]/gu, '_') + '.fontastic';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setMessage('');
  }
  async function open(file: File) {
    try {
      const variant = file.size <= 16384 && parseVariant(JSON.parse(await file.text()));
      if (!variant) throw Error();
      onImport(variant);
      setMessage(variant.name + ' · ' + variant.font);
    } catch { setMessage(es ? 'Variante no válida.' : 'Invalid variant.'); }
  }
  return <div style={{ display:'grid', gap:10, fontSize:13, padding:'12px 0', minWidth:0 }}>
    <div style={{ display:'flex', gap:5, alignItems:'center' }}>
      {toggle('weight', es?'Negrita':'Bold', <strong>B</strong>)}
      {toggle('italic', es?'Cursiva':'Italic', <i>I</i>)}
      {toggle('underline', es?'Subrayado':'Underline', <u>U</u>)}
      {toggle('strike', es?'Tachado':'Strike', <s>S</s>)}
      <button type="button" style={{ ...textButton, marginLeft:'auto' }} onClick={() => { onChange({}); setMessage(''); }}>{es?'Restablecer':'Reset'}</button>
    </div>
    <div style={{ display:'flex', gap:4 }} role="group" aria-label={es ? 'Mayúsculas y minúsculas' : 'Letter case'}>
      {(['auto','original','upper','lower'] as const).map((key, i) => {
        const active = (value.letterCase ?? 'auto') === key;
        const label = (es ? ['Auto','Original','Mayúsculas','Minúsculas'] : ['Auto','Original','Uppercase','Lowercase'])[i];
        return <button key={key} type="button" title={label} aria-label={label} aria-pressed={active}
          style={{...bare, flex:1, padding:'5px 0', textAlign:'center', borderRadius:6, color:'inherit', background:active?'#3a3a42':'transparent'}}
          onClick={() => {
            const next = { ...value };
            if (key === 'auto') delete next.letterCase;
            else next.letterCase = key;
            onChange(next);
          }}>{['Auto','Original','AA','aa'][i]}</button>;
      })}
    </div>
    {(Object.keys(labels) as (keyof typeof typeRanges)[]).map(k => {
      if (k === 'stroke') return <div key={k} style={{display:'flex',gap:9,alignItems:'center'}}>
        <label style={{display:'flex',alignItems:'center',gap:6}}>
          <input type="checkbox" style={{accentColor:'var(--ft-accent, #3b82f6)'}} checked={value.stroke !== undefined} onChange={e => {
            const next = {...value};
            if (e.target.checked) next.stroke = 6;
            else { delete next.stroke; delete next.strokeColor; }
            onChange(next);
          }}/>{labels.stroke}
        </label>
        {value.stroke === undefined ? <span style={{marginLeft:'auto'}}>{es?'Automático':'Automatic'}</span> : <>
          <input type="range" aria-label={es?'Grosor del contorno':'Stroke width'} min={0} max={14} value={value.stroke}
            style={{minWidth:0,flex:1,accentColor:'var(--ft-accent, #3b82f6)'}} onChange={e => onChange({...value, stroke:Number(e.target.value)})}/>
          <span>{value.stroke}%</span>
          <input type="color" aria-label={es?'Color del contorno':'Stroke color'} value={value.strokeColor ?? '#000000'}
            style={{width:30,height:26,padding:0,border:0}} onChange={e => onChange({...value, strokeColor:e.target.value})}/>
        </>}
      </div>;
      if (!showLineHeight && k === 'lineHeight') return null;
      const [min,max,step] = typeRanges[k];
      const v = value[k] ?? (k === 'width' || k === 'lineHeight' ? 100 : 0);
      return <label key={k} style={{ display:'grid', gridTemplateColumns:'6em 1fr 4em', alignItems:'center', gap:6 }}>
        {labels[k]}
        <input type="range" aria-label={labels[k]} min={k === 'weight' ? 0 : min} max={max} step={step} value={v}
          style={{ minWidth:0, width:'100%', accentColor:'var(--ft-accent, #3b82f6)' }}
          onChange={e => {
            const next = { ...value, [k]: Number(e.target.value) };
            if ((k === 'weight' || k === 'slant') && !next[k]) delete next[k];
            onChange(next);
          }}/>
        <span style={{ textAlign:'right', fontVariantNumeric:'tabular-nums' }}>{k === 'weight' ? v || 'Auto' : v + (k === 'slant' ? '°' : '%')}</span>
      </label>;
    })}
    <div style={{ display:'flex', justifyContent:'space-between', gap:6 }}>
      <button type="button" style={textButton} onClick={save}>{es?'Guardar variante':'Save variant'}</button>
      <label style={{ cursor:'pointer', position:'relative' }}>{es?'Abrir':'Open'} .fontastic
        <input style={{ position:'absolute', inset:0, opacity:0, width:'100%', cursor:'pointer' }} type="file" accept=".fontastic" onChange={e => {
          const file = e.target.files?.[0]; e.target.value = ''; if (file) void open(file);
        }}/>
      </label>
    </div>
    {message && <span role="status">{message}</span>}
  </div>;
}
