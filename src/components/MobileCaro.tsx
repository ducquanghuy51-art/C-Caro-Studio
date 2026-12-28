import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { AudioLines, Award, BookOpen, Check, ChevronRight, Clock3, Crosshair, History, House, Minus, Palette, Pause, Play, Plus, RotateCcw, Settings2, ShieldCheck, TriangleAlert, Undo2, Volume2, VolumeX, X } from 'lucide-react';
import { CaroBoard, type BoardHandle } from './CaroBoard';
import type { CaroOptions, CaroRecord } from '../platform/caroSession';
import type { AIDifficulty, GameMode, GameRule, GameState, PieceColors, ThemeId } from '../game/types';
import { THEMES, type ThemeConfig } from '../game/themes';

export type MobilePanel = 'new' | 'restart' | 'history' | 'records' | 'rules' | 'audio' | 'theme' | null;
interface Props {
  phase: 'title' | 'playing' | 'paused' | 'gameover'; game: GameState; options: CaroOptions;
  theme: ThemeConfig; themeId: ThemeId; colors: PieceColors; seconds: number; muted: boolean; volume: number;
  hasSaved: boolean; records: CaroRecord[]; aiThinking: boolean; panel: MobilePanel;
  onPanel: (v: MobilePanel) => void; onOptions: (v: CaroOptions) => void; onStart: (v: CaroOptions) => void;
  onResume: () => void; onPlace: (x: number, y: number) => void; onUndo: () => void; onJump: (index: number) => void;
  onPause: () => void; onRestart: () => void; onHome: () => void; onInspect: () => void; onMute: () => void;
  onVolume: (v: number) => void; onTheme: (v: ThemeId) => void;
}
const time = (s: number) => String(Math.floor(s/60)).padStart(2,'0') + ':' + String(s%60).padStart(2,'0');
const ruleLabel = (r: GameRule) => r === 'vietnamese' ? 'Caro Việt' : 'Gomoku';
const ruleDescription = (r: GameRule) => r === 'vietnamese'
  ? 'Năm quân liên tiếp, không bị đối phương chặn cả hai đầu.'
  : 'Năm quân liên tiếp theo hàng, cột hoặc đường chéo là thắng.';
function Segments<T extends string>({label, values, value, onChange}: {
  label: string; values: [T,string][]; value: T; onChange: (v:T)=>void;
}) {
  return <fieldset className="caro-field"><legend>{label}</legend><div className="caro-segments">
    {values.map(([v,l])=><button type="button" key={v} aria-pressed={value===v} onClick={()=>onChange(v)}>{l}</button>)}
  </div></fieldset>;
}
function Options({value,onChange,showRule=false}: {value:CaroOptions; onChange:(v:CaroOptions)=>void; showRule?:boolean}) {
  return <div className="caro-options">
    <Segments<GameMode> label="Chế độ chơi" values={[[ 'ai','Đấu AI'],['pvp','Hai người']]} value={value.mode}
      onChange={mode=>onChange({...value,mode})}/>
    {value.mode==='ai' && <Segments<AIDifficulty> label="Độ khó AI" values={[[ 'easy','Dễ'],['medium','Vừa'],['hard','Khó']]}
      value={value.difficulty} onChange={difficulty=>onChange({...value,difficulty})}/>}
    {showRule && <RuleOptions value={value} onChange={onChange}/>}
  </div>;
}
function RuleOptions({value,onChange}: {value:CaroOptions; onChange:(v:CaroOptions)=>void}) {
  return <div className="caro-options">
    <Segments<GameRule> label="Luật thắng" values={(['vietnamese','freestyle'] as GameRule[]).map(r=>[r,ruleLabel(r)])}
      value={value.rule} onChange={rule=>onChange({...value,rule})}/>
    <p className="caro-help">{ruleDescription(value.rule)}</p>
  </div>;
}
function IconButton({label,children,onClick,disabled=false,pressed}: {
  label:string; children:ReactNode; onClick:()=>void; disabled?:boolean; pressed?:boolean;
}) {
  return <button type="button" className="caro-icon" title={label} aria-label={label}
    aria-pressed={pressed} disabled={disabled} onClick={onClick}>{children}</button>;
}
function Dialog({title, icon, children, onClose}: {title:string; icon:ReactNode; children:ReactNode; onClose:()=>void}) {
  const id = useId(), box = useRef<HTMLElement>(null), closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(()=>{
    const previous = document.activeElement as HTMLElement | null, el = box.current;
    el?.focus();
    const key = (e:KeyboardEvent) => {
      if (e.key==='Escape') {e.preventDefault(); e.stopPropagation(); closeRef.current(); return;}
      if (e.key!=='Tab' || !el) return;
      const items = Array.from(el.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), [tabindex="0"]'));
      if (!items.length) {e.preventDefault(); return;}
      if (e.shiftKey && (document.activeElement===items[0] || document.activeElement===el)) {
        e.preventDefault(); items[items.length-1].focus();
      } else if (!e.shiftKey && (document.activeElement===items[items.length-1] || document.activeElement===el)) {
        e.preventDefault(); items[0].focus();
      }
    };
    document.addEventListener('keydown',key,true);
    return ()=>{document.removeEventListener('keydown',key,true); if(previous?.isConnected) previous.focus();};
  }, []);
  return <div className="caro-scrim" onClick={onClose}>
    <section ref={box} tabIndex={-1} className="caro-dialog" role="dialog" aria-modal="true" aria-labelledby={id}
      onClick={e=>e.stopPropagation()}>
      <header className="caro-dialog-head"><span className="caro-dialog-mark">{icon}</span><h2 id={id}>{title}</h2>
        <IconButton label="Đóng" onClick={onClose}><X size={18}/></IconButton></header>
      <div className="caro-dialog-body">{children}</div>
    </section>
  </div>;
}
export function MobileCaro(p: Props) {
  const board = useRef<BoardHandle>(null);
  const [draft, setDraft] = useState(p.options);
  const [notice, setNotice] = useState<{title:string; subtitle:string|null}|null>(null);
  const playing = p.phase !== 'title';
  const last = p.game.currentIndex >= 0 ? p.game.moves[p.game.currentIndex] : null;
  useEffect(()=>{
    if (p.phase!=='playing' || p.panel || p.game.win || !last || !p.game.threats.bannerTitle) {setNotice(null); return;}
    setNotice({title:p.game.threats.bannerTitle,subtitle:p.game.threats.bannerSubtitle});
    const timer = window.setTimeout(()=>setNotice(null),2800);
    return ()=>window.clearTimeout(timer);
  },[p.phase,p.panel,p.game.win,last?.key,p.game.threats.bannerTitle,p.game.threats.bannerSubtitle]);
  const openNew = () => {
    setDraft(playing ? {mode:p.game.mode,rule:p.game.rule,difficulty:p.game.difficulty} : p.options);
    p.onPanel('new');
  };
  const start = (v:CaroOptions) => {p.onPanel(null); p.onStart(v);};
  const close = () => {if(p.panel) p.onPanel(null); else p.onInspect();};
  const style = { '--caro-bg':p.theme.bgHex, '--caro-surface':p.theme.uiSurface,
    '--caro-elevated':p.theme.uiSurfaceElevated, '--caro-border':p.theme.uiBorder, '--caro-text':p.theme.uiText,
    '--caro-muted':p.theme.uiTextMuted, '--caro-accent':p.theme.uiAccent, '--caro-on-accent':p.theme.uiAccentText,
    '--caro-control':p.theme.uiControlBg, '--piece-x':p.colors.X, '--piece-o':p.colors.O } as CSSProperties;
  const canPlace = p.phase==='playing' && !p.panel && !p.game.win && !(p.game.mode==='ai' && (p.aiThinking || p.game.currentTurn===p.game.aiPlayer));
  const turn = p.phase==='paused' ? 'Tạm dừng' : p.game.win ? 'Ván kết thúc' : p.aiThinking ? 'AI đang tính' :
    p.game.mode==='ai' ? (p.game.currentTurn==='X' ? 'Lượt của bạn' : 'Lượt AI') : 'Lượt '+p.game.currentTurn;
  const result = p.game.win?.winner;
  const resultTitle = p.game.mode==='ai' ? (result==='X' ? 'Bạn chiến thắng' : 'AI chiến thắng') : 'Bên '+result+' thắng';
  const dialog = p.panel ?? (p.phase==='gameover' ? 'result' : null);
  const titles = {new:'Ván mới',restart:'Chơi lại',history:'Lịch sử nước đi',records:'Kỷ lục',rules:'Luật chơi',
    audio:'Âm thanh',theme:'Giao diện',result:'Kết quả ván đấu'};
  const icons = {new:<Plus size={20}/>,restart:<RotateCcw size={19}/>,history:<History size={19}/>,
    records:<Award size={19}/>,rules:<BookOpen size={19}/>,audio:<Volume2 size={19}/>,
    theme:<Palette size={19}/>,result:<Award size={19}/>};
  return <main className={'caro-shell '+(playing ? 'is-playing' : 'is-home')} style={style}>
    {!playing ? <div className="caro-home">
      <header className="caro-brand">
        <div className="caro-emblem" aria-hidden="true"><span>×</span><i>○</i></div>
        <div><p>STUDIO · CARO</p><h1>Cờ Caro Studio</h1></div>
      </header>
      <section className="caro-home-options" aria-label="Thiết lập ván">
        <Options value={p.options} onChange={p.onOptions}/>
      </section>
      <div className="caro-home-actions">
        <button className="caro-primary" onClick={()=>p.hasSaved ? openNew() : start(p.options)}><Play size={18} fill="currentColor"/> Ván mới</button>
        {p.hasSaved && <button onClick={p.onResume}><RotateCcw size={18}/> Tiếp tục</button>}
      </div>
      <nav className="caro-home-tools" aria-label="Tiện ích">
        <button onClick={()=>p.onPanel('rules')}><BookOpen size={19}/><span>Luật</span></button>
        <button onClick={()=>p.onPanel('audio')}>{p.muted?<VolumeX size={19}/>:<Volume2 size={19}/>}<span>Âm thanh</span></button>
        <button onClick={()=>p.onPanel('theme')}><Palette size={19}/><span>Giao diện</span></button>
        <button onClick={()=>p.onPanel('records')}><Award size={19}/><span>Kỷ lục</span></button>
      </nav>
    </div> : <>
      <header className="caro-header">
        <div className="caro-turn"><b className={'caro-token token-'+p.game.currentTurn}>{p.game.currentTurn}</b>
          <div><strong>{turn}</strong><small>{ruleLabel(p.game.rule)} · {p.game.currentIndex+1} nước</small></div>
        </div>
        <div className="caro-clock" aria-label={'Thời gian '+time(p.seconds)}><Clock3 size={17}/><span>{time(p.seconds)}</span></div>
        <nav className="caro-header-actions" aria-label="Điều khiển ván">
          <IconButton label={p.phase==='paused'?'Tiếp tục':'Tạm dừng'} pressed={p.phase==='paused'} onClick={p.onPause} disabled={!!p.game.win}>
            {p.phase==='paused'?<Play size={19}/>:<Pause size={19}/>}</IconButton>
          <IconButton label="Trang chủ" onClick={p.onHome}><House size={19}/></IconButton>
          <IconButton label="Chơi lại" onClick={()=>p.onPanel('restart')}><RotateCcw size={19}/></IconButton>
          <IconButton label="Ván mới" onClick={openNew}><Plus size={20}/></IconButton>
          <IconButton label={p.muted?'Bật âm thanh':'Tắt âm thanh'} onClick={p.onMute}>{p.muted?<VolumeX size={19}/>:<Volume2 size={19}/>}</IconButton>
        </nav>
      </header>
      <section className="caro-stage" aria-label="Khu vực bàn cờ">
        <CaroBoard ref={board} game={p.game} theme={p.theme} colors={p.colors} interactive={canPlace} onPlace={p.onPlace}/>
        {p.phase==='paused' && !p.panel && <div className="caro-paused" role="status"><Pause size={24}/>
          <strong>Đã tạm dừng</strong><span>Chạm nút Tiếp tục để chơi</span></div>}
        {notice && p.phase==='playing' && !p.panel && <div className="caro-notice" role="status">
          <TriangleAlert size={19}/><div><strong>{notice.title}</strong>{notice.subtitle && <span>{notice.subtitle}</span>}</div>
        </div>}
      </section>
      <footer className="caro-controls" aria-label="Công cụ bàn cờ">
        <div className="caro-control-group">
          <IconButton label="Đi lại" onClick={p.onUndo} disabled={p.game.currentIndex<0}><Undo2 size={19}/></IconButton>
          <IconButton label="Lịch sử nước đi" onClick={()=>p.onPanel('history')}><History size={19}/></IconButton>
        </div>
        <div className="caro-control-group">
          <IconButton label="Thu nhỏ" onClick={()=>board.current?.zoom(1/1.2)}><Minus size={19}/></IconButton>
          <IconButton label="Căn về nước gần nhất" onClick={()=>board.current?.center()}><Crosshair size={19}/></IconButton>
          <IconButton label="Phóng to" onClick={()=>board.current?.zoom(1.2)}><Plus size={19}/></IconButton>
        </div>
        <IconButton label="Giao diện" onClick={()=>p.onPanel('theme')}><Palette size={19}/></IconButton>
      </footer>
    </>}
    {dialog && <Dialog key={dialog} title={titles[dialog]} icon={icons[dialog]} onClose={close}>
      {dialog==='new' && <><Options value={draft} onChange={setDraft} showRule/>
        {p.hasSaved && <p className="caro-help">Ván mới sẽ thay thế ván đang lưu.</p>}
        <div className="caro-dialog-actions"><button onClick={close}>Hủy</button><button className="caro-primary" onClick={()=>start(draft)}><Play size={17}/> Bắt đầu</button></div></>}
      {dialog==='restart' && <><p className="caro-help">Đặt lại bàn hiện tại và giữ nguyên chế độ, độ khó, luật thắng?</p>
        <div className="caro-dialog-actions"><button onClick={close}>Hủy</button>
          <button className="caro-primary" onClick={()=>{p.onPanel(null);p.onRestart();}}><RotateCcw size={17}/> Chơi lại</button></div></>}
      {dialog==='history' && <div className="caro-list">
        <button aria-pressed={p.game.currentIndex===-1} onClick={()=>{p.onJump(-1);close();}}><span>Bàn trống</span><ChevronRight size={16}/></button>
        {p.game.moves.map(m=><button key={m.index} aria-pressed={m.index===p.game.currentIndex} onClick={()=>{p.onJump(m.index);close();}}>
          <span>{m.moveNumber}. Bên {m.player} · {m.label}</span>{m.index===p.game.currentIndex?<Check size={16}/>:<ChevronRight size={16}/>}</button>)}
      </div>}
      {dialog==='records' && <div className="caro-list">
        {p.records.length ? p.records.map(r=><div className="caro-record" key={r.id}><b>Bên {r.winner} thắng</b>
          <span>{r.moves} nước · {time(r.seconds)}</span></div>) : <p className="caro-help">Chưa có ván hoàn thành.</p>}
      </div>}
      {dialog==='rules' && <>{playing ? <div className="caro-rule-current"><strong>{ruleLabel(p.game.rule)}</strong>
        <p className="caro-help">{ruleDescription(p.game.rule)}</p><p className="caro-help"><ShieldCheck size={16}/> Luật được giữ nguyên trong ván hiện tại.</p>
        </div> : <RuleOptions value={p.options} onChange={p.onOptions}/>} 
        <p className="caro-help">Chạm ô để đánh. Kéo để di chuyển, chụm hai ngón để thu phóng.</p></>}
      {dialog==='audio' && <div className="caro-settings">
        <button className="caro-setting-row" onClick={p.onMute} aria-pressed={!p.muted}>
          {p.muted?<VolumeX size={19}/>:<Volume2 size={19}/>} <span>{p.muted?'Bật âm thanh':'Âm thanh đang bật'}</span>
        </button>
        <label className="caro-volume"><span><AudioLines size={17}/> Âm lượng</span><strong>{Math.round(p.volume*100)}%</strong>
          <input type="range" min="0" max="1" step=".05" value={p.volume} onChange={e=>p.onVolume(Number(e.target.value))}/></label>
      </div>}
      {dialog==='theme' && <div className="caro-settings">
        <p className="caro-help"><Settings2 size={16}/> Chọn chất liệu hiển thị bàn cờ.</p>
        <div className="caro-theme-list">{(Object.keys(THEMES) as ThemeId[]).map(id=>
          <button key={id} aria-pressed={id===p.themeId} onClick={()=>p.onTheme(id)}>
            <span className="caro-swatches">{THEMES[id].swatchPreview.map((c,i)=><i key={i} style={{background:c}}/>)}</span>
            <span>{THEMES[id].name}</span>{id===p.themeId && <Check size={16}/>}</button>)}</div>
      </div>}
      {dialog==='result' && <><div className="caro-result"><strong>{resultTitle}</strong>
        <span>{p.game.currentIndex+1} nước · {time(p.seconds)}</span></div>
        <div className="caro-dialog-actions"><button onClick={p.onHome}><House size={17}/> Trang chủ</button>
          <button onClick={close}><Crosshair size={17}/> Xem bàn</button>
          <button className="caro-primary" onClick={openNew}><Plus size={17}/> Ván mới</button></div></>}
    </Dialog>}
  </main>;
}
