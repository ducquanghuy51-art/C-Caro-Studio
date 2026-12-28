import { useRef, useState, type CSSProperties } from 'react';
import { ArrowLeft, AudioLines, Check, ChevronRight, Clock3, Crosshair, History, House, Minus, Pause, Play, Plus, RotateCcw, Settings2, Trophy, Undo2, Volume2, VolumeX } from 'lucide-react';
import { CaroBoard, type BoardHandle } from './CaroBoard';
import type { CaroOptions, CaroRecord } from '../platform/caroSession';
import type { AIDifficulty, GameMode, GameRule, GameState, PieceColors, ThemeId } from '../game/types';
import { THEMES, type ThemeConfig } from '../game/themes';

export type MobilePanel = 'new' | 'history' | 'records' | 'settings' | null;
interface Props {
  phase: 'title' | 'playing' | 'paused' | 'gameover'; game: GameState; options: CaroOptions;
  theme: ThemeConfig; themeId: ThemeId; colors: PieceColors; seconds: number; muted: boolean; volume: number;
  hasSaved: boolean; records: CaroRecord[]; aiThinking: boolean; panel: MobilePanel;
  onPanel: (v: MobilePanel) => void; onOptions: (v: CaroOptions) => void; onStart: (v: CaroOptions) => void;
  onResume: () => void; onPlace: (x: number, y: number) => void; onUndo: () => void; onJump: (index: number) => void;
  onPause: () => void; onHome: () => void; onInspect: () => void; onMute: () => void;
  onVolume: (v: number) => void; onTheme: (v: ThemeId) => void;
}
const time = (s: number) => String(Math.floor(s/60)).padStart(2,'0') + ':' + String(s%60).padStart(2,'0');
const ruleLabel = (r: GameRule) => r === 'vietnamese' ? 'Caro Việt' : 'Gomoku';
function Options({ value, onChange }: { value: CaroOptions; onChange: (v: CaroOptions) => void }) {
  return <div className="caro-options">
    <fieldset><legend>Chế độ</legend><div className="caro-segments">
      {([['ai','Đấu AI'],['pvp','Hai người']] as [GameMode,string][]).map(([v,l]) =>
        <button key={v} aria-pressed={value.mode===v} onClick={()=>onChange({...value,mode:v})}>{l}</button>)}
    </div></fieldset>
    {value.mode === 'ai' && <fieldset><legend>Độ khó AI</legend><div className="caro-segments">
      {([['easy','Dễ'],['medium','Vừa'],['hard','Khó']] as [AIDifficulty,string][]).map(([v,l]) =>
        <button key={v} aria-pressed={value.difficulty===v} onClick={()=>onChange({...value,difficulty:v})}>{l}</button>)}
    </div></fieldset>}
    <fieldset><legend>Luật thắng</legend><div className="caro-segments">
      {(['vietnamese','freestyle'] as GameRule[]).map(v =>
        <button key={v} aria-pressed={value.rule===v} onClick={()=>onChange({...value,rule:v})}>{ruleLabel(v)}</button>)}
    </div><p className="caro-help">{value.rule === 'vietnamese' ? 'Năm quân liên tiếp, không bị chặn cả hai đầu.' : 'Năm quân liên tiếp là thắng.'}</p></fieldset>
  </div>;
}
function IconButton({ label, children, onClick, disabled = false }: {label:string; children:React.ReactNode; onClick:()=>void; disabled?:boolean}) {
  return <button className="caro-icon" title={label} aria-label={label} disabled={disabled} onClick={onClick}>{children}</button>;
}
export function MobileCaro(p: Props) {
  const board = useRef<BoardHandle>(null);
  const [draft, setDraft] = useState(p.options);
  const playing = p.phase !== 'title';
  const openNew = () => {
    setDraft(playing ? {mode:p.game.mode,rule:p.game.rule,difficulty:p.game.difficulty} : p.options);
    p.onPanel('new');
  };
  const start = (v: CaroOptions) => {p.onPanel(null); p.onStart(v);};
  const style = { '--caro-bg':p.theme.bgHex, '--caro-surface':p.theme.uiSurface,
    '--caro-elevated':p.theme.uiSurfaceElevated, '--caro-border':p.theme.uiBorder, '--caro-text':p.theme.uiText,
    '--caro-muted':p.theme.uiTextMuted, '--caro-accent':p.theme.uiAccent, '--caro-on-accent':p.theme.uiAccentText,
    '--caro-control':p.theme.uiControlBg, '--piece-x':p.colors.X, '--piece-o':p.colors.O } as CSSProperties;
  const canPlace = p.phase === 'playing' && !p.game.win && !(p.game.mode==='ai' && (p.aiThinking || p.game.currentTurn===p.game.aiPlayer));
  const turn = p.phase==='paused' ? 'Tạm dừng' : p.game.win ? 'Ván kết thúc' : p.aiThinking ? 'AI đang tính' :
    p.game.mode==='ai' ? (p.game.currentTurn==='X' ? 'Lượt của bạn' : 'Lượt AI') : 'Lượt '+p.game.currentTurn;
  return <main className={'caro-shell '+(playing ? 'is-playing' : 'is-home')} style={style}>
    {!playing ? <div className="caro-home">
      <div className="caro-brand">
        <div className="caro-emblem" aria-hidden="true"><span>×</span><i>○</i></div>
        <div><p>CARO STUDIO</p><h1>Cờ Caro Studio</h1><span className="caro-subtitle">Bàn cờ mở rộng · Đấu trí mỗi ngày</span></div>
      </div>
      <Options value={p.options} onChange={p.onOptions}/>
      <div className="caro-home-actions">
        <button className="caro-primary" onClick={()=>p.hasSaved ? openNew() : start(p.options)}><Play size={19}/> Ván mới</button>
        {p.hasSaved && <button onClick={p.onResume}><RotateCcw size={18}/> Tiếp tục</button>}
      </div>
      <div className="caro-home-tools">
        <button onClick={()=>p.onPanel('records')}><Trophy size={19}/> Kỷ lục</button>
        <button onClick={()=>p.onPanel('settings')}><Settings2 size={19}/> Thiết lập</button>
      </div>
    </div> : <>
      <header className="caro-header">
        <div className="caro-turn"><b className={'caro-token token-'+p.game.currentTurn}>{p.game.currentTurn}</b>
          <div><strong>{turn}</strong><small>{ruleLabel(p.game.rule)} · {p.game.currentIndex+1} nước</small></div>
        </div>
        <div className="caro-clock"><Clock3 size={16}/><span>{time(p.seconds)}</span></div>
        <nav className="caro-header-actions" aria-label="Điều khiển ván">
          <IconButton label={p.phase==='paused'?'Tiếp tục':'Tạm dừng'} onClick={p.onPause} disabled={!!p.game.win}>
            {p.phase==='paused'?<Play size={19}/>:<Pause size={19}/>}</IconButton>
          <IconButton label="Trang chủ" onClick={p.onHome}><House size={19}/></IconButton>
          <IconButton label="Ván mới" onClick={openNew}><Plus size={20}/></IconButton>
          <IconButton label={p.muted?'Bật âm thanh':'Tắt âm thanh'} onClick={p.onMute}>{p.muted?<VolumeX size={19}/>:<Volume2 size={19}/>}</IconButton>
        </nav>
      </header>
      <section className="caro-stage" aria-label="Khu vực bàn cờ">
        <CaroBoard ref={board} game={p.game} theme={p.theme} colors={p.colors} interactive={canPlace} onPlace={p.onPlace}/>
        {p.phase==='paused' && <div className="caro-paused"><Pause size={20}/><span>Đã tạm dừng</span><button onClick={p.onPause}><Play size={16}/> Tiếp tục</button></div>}
      </section>
      <footer className="caro-controls">
        <div className="caro-control-group">
          <IconButton label="Đi lại" onClick={p.onUndo} disabled={p.game.currentIndex<0}><Undo2 size={19}/></IconButton>
          <IconButton label="Lịch sử nước đi" onClick={()=>p.onPanel('history')}><History size={19}/></IconButton>
        </div>
        <div className="caro-control-group">
          <IconButton label="Thu nhỏ" onClick={()=>board.current?.zoom(1/1.2)}><Minus size={19}/></IconButton>
          <IconButton label="Căn về nước gần nhất" onClick={()=>board.current?.center()}><Crosshair size={19}/></IconButton>
          <IconButton label="Phóng to" onClick={()=>board.current?.zoom(1.2)}><Plus size={19}/></IconButton>
        </div>
        <IconButton label="Thiết lập" onClick={()=>p.onPanel('settings')}><Settings2 size={19}/></IconButton>
      </footer>
    </>}
    {(p.panel || p.phase==='gameover') && <div className="caro-scrim" onClick={()=>p.panel ? p.onPanel(null) : p.onInspect()}>
      <section className="caro-dialog" role="dialog" aria-modal="true" onClick={e=>e.stopPropagation()}>
        {p.panel==='new' && <><h2>Ván mới</h2><Options value={draft} onChange={setDraft}/>
          {p.hasSaved && <p className="caro-help">Ván mới sẽ thay thế ván đang lưu.</p>}
          <div className="caro-dialog-actions"><button onClick={()=>p.onPanel(null)}>Hủy</button><button className="caro-primary" onClick={()=>start(draft)}><Play size={17}/> Bắt đầu</button></div></>}
        {p.panel==='history' && <><h2>Lịch sử nước đi</h2><div className="caro-list">
          <button onClick={()=>{p.onJump(-1);p.onPanel(null);}}><span>Bàn trống</span><ChevronRight size={16}/></button>
          {p.game.moves.map(m=><button key={m.index} aria-pressed={m.index===p.game.currentIndex} onClick={()=>{p.onJump(m.index);p.onPanel(null);}}>
            <span>{m.moveNumber}. {m.player} · {m.label}</span>{m.index===p.game.currentIndex?<Check size={16}/>:<ChevronRight size={16}/>}</button>)}
        </div></>}
        {p.panel==='records' && <><h2>Kỷ lục & ván đấu</h2><div className="caro-list">
          {p.records.length ? p.records.map(r=><div className="caro-record" key={r.id}><b>{r.winner} thắng</b><span>{r.moves} nước · {time(r.seconds)}</span></div>) : <p className="caro-help">Chưa có ván hoàn thành.</p>}
        </div></>}
        {p.panel==='settings' && <><h2>Thiết lập</h2><div className="caro-setting-list">
          <button onClick={p.onMute}>{p.muted?<VolumeX size={18}/>:<Volume2 size={18}/>} {p.muted?'Bật âm thanh':'Tắt âm thanh'}</button>
          <label><AudioLines size={18}/> Âm lượng <input type="range" min="0" max="1" step=".05" value={p.volume} onChange={e=>p.onVolume(Number(e.target.value))}/></label>
          <fieldset><legend>Giao diện</legend><div className="caro-segments">{(Object.keys(THEMES) as ThemeId[]).map(id=>
            <button key={id} aria-pressed={id===p.themeId} onClick={()=>p.onTheme(id)}>{THEMES[id].name}</button>)}</div></fieldset>
        </div></>}
        {!p.panel && p.phase==='gameover' && <><h2>{p.game.win?.winner} thắng</h2><p className="caro-help">{p.game.currentIndex+1} nước · {time(p.seconds)}</p>
          <div className="caro-dialog-actions"><button onClick={p.onInspect}><Crosshair size={16}/> Xem bàn</button><button className="caro-primary" onClick={openNew}><RotateCcw size={16}/> Chơi lại</button></div></>}
        {p.panel && <button className="caro-close" onClick={()=>p.onPanel(null)}><ArrowLeft size={16}/> Đóng</button>}
        {!p.panel && p.phase==='gameover' && <button className="caro-close" onClick={p.onHome}><House size={16}/> Trang chủ</button>}
      </section>
    </div>}
  </main>;
}
