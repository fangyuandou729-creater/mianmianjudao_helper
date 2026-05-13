import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Bot,
  Building2,
  ChartNoAxesCombined,
  ChevronRight,
  ExternalLink,
  FileAudio,
  FilePlus2,
  Heart,
  History,
  Home,
  ImagePlus,
  KeyRound,
  MessageSquareText,
  Mic,
  Paperclip,
  Search,
  Send,
  Sparkles,
  Square,
  Star,
  Table2,
  Trophy,
  Upload,
  UserRound
} from 'lucide-react';
import appIcon from '../assets/app-icon.png';
import aiInterviewer from '../assets/ai-interviewer.png';
import './styles.css';

const api = window.mianApi;
const CUSTOM = '__custom__';

function fileUrl(path) {
  if (!path) return '';
  return `file:///${String(path).replace(/\\/g, '/')}`;
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function App() {
  const [view, setView] = useState('home');
  const [companies, setCompanies] = useState([]);
  const [selectedCompanyId, setSelectedCompanyId] = useState('bytedance');
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [selectedRoundId, setSelectedRoundId] = useState('');
  const [experiences, setExperiences] = useState([]);
  const [processes, setProcesses] = useState([]);
  const [selectedProcessId, setSelectedProcessId] = useState(null);
  const [profile, setProfile] = useState(null);
  const [query, setQuery] = useState('');
  const [toast, setToast] = useState('');
  const [offerRefreshKey, setOfferRefreshKey] = useState(0);

  async function refresh() {
    const [companyRows, profileRow, processRows] = await Promise.all([api.listCompanies(), api.getProfile(), api.listProcesses()]);
    setCompanies(companyRows);
    setProfile(profileRow);
    setProcesses(processRows);
    if ((!selectedProcessId || !processRows.some((item) => item.id === selectedProcessId)) && processRows[0]) setSelectedProcessId(processRows[0].id);
    const currentCompany = companyRows.find((c) => c.id === selectedCompanyId) || companyRows[0];
    const currentRole = currentCompany?.roles.find((r) => r.id === selectedRoleId) || currentCompany?.roles[0];
    if (currentCompany && !selectedCompanyId) setSelectedCompanyId(currentCompany.id);
    if (currentRole && !selectedRoleId) setSelectedRoleId(currentRole.id);
    if (currentRole && !selectedRoundId) setSelectedRoundId(currentRole.rounds[0]?.id || '');
  }

  async function refreshExperiences(companyId = selectedCompanyId, roleId = selectedRoleId, roundId = selectedRoundId) {
    setExperiences(await api.listExperiences({ companyId, roleId, roundId }));
  }

  useEffect(() => {
    refresh();
  }, []);

  useEffect(() => {
    if (selectedCompanyId && selectedRoleId) refreshExperiences();
  }, [selectedCompanyId, selectedRoleId, selectedRoundId]);

  useEffect(() => {
    if (view === 'company' && selectedProcess) {
      refreshExperiences(selectedProcess.companyId, selectedProcess.roleId, selectedProcess.roundId);
    }
  }, [view, selectedProcessId, processes]);

  const selectedProcess = processes.find((item) => item.id === selectedProcessId) || processes[0];
  const filteredCompanies = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    if (!keyword) return companies;
    return companies.filter((company) =>
      [company.name, company.industry, company.city, company.summary, ...company.hotRoles].some((item) => String(item).toLowerCase().includes(keyword))
    );
  }, [companies, query]);

  async function startTracking(company, roleId) {
    const role = company.roles.find((item) => item.id === roleId) || company.roles[0];
    const result = await api.startProcess({ companyId: company.id, roleId: role?.id });
    if (result.ok) {
      setProcesses(result.processes || []);
      const next = result.processes?.find((item) => item.companyId === company.id && item.roleId === role?.id) || result.processes?.[0];
      setSelectedProcessId(next?.id || null);
      showToast('已加入流程地图');
    } else {
      showToast(result.error || '加入失败');
    }
  }

  function showToast(text) {
    setToast(text);
    window.setTimeout(() => setToast(''), 2200);
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <img className="brand-icon" src={appIcon} alt="面面俱到" />
          <div>
            <strong>面面俱到</strong>
            <span>Interview Atlas</span>
          </div>
        </div>
        <NavButton active={view === 'home'} icon={<Home />} label="公司广场" onClick={() => setView('home')} />
        <NavButton active={view === 'company'} icon={<Building2 />} label="流程地图" onClick={() => setView('company')} />
        <NavButton active={view === 'upload'} icon={<FilePlus2 />} label="上传面经" onClick={() => setView('upload')} />
        <NavButton active={view === 'profile'} icon={<UserRound />} label="个人中心" onClick={() => setView('profile')} />
        <NavButton active={view === 'interview'} icon={<Bot />} label="AI 面试" onClick={() => setView('interview')} />
        <NavButton active={view === 'offers'} icon={<Table2 />} label="Offer 对比" onClick={() => setView('offers')} />
        <button className="sidebar-foot" onClick={() => setView('profile')}>
          <Sparkles size={18} />
          <span>{profile?.grade?.name || '求职村新手'}</span>
        </button>
      </aside>

      <main className="content">
        {view === 'home' && <HomeView companies={filteredCompanies} query={query} setQuery={setQuery} startTracking={startTracking} />}
        {view === 'company' && (
          <ProcessMapView
            processes={processes}
            selectedProcessId={selectedProcessId}
            setSelectedProcessId={setSelectedProcessId}
            experiences={experiences}
            onFavorite={async (id) => {
              await api.toggleFavorite(id);
              if (selectedProcess) await refreshExperiences(selectedProcess.companyId, selectedProcess.roleId, selectedProcess.roundId);
              await refresh();
            }}
            updateRound={async (process, roundId) => {
              const result = await api.updateProcessRound({ id: process.id, roundId });
              setProcesses(result.processes || []);
              setSelectedProcessId(process.id);
              await refreshExperiences(process.companyId, process.roleId, roundId);
            }}
            removeProcess={async (id) => {
              const result = await api.removeProcess(id);
              setProcesses(result.processes || []);
              setSelectedProcessId(result.processes?.[0]?.id || null);
              setExperiences([]);
              showToast('已从流程地图移除');
            }}
            goUpload={(process) => {
              setSelectedCompanyId(process.companyId);
              setSelectedRoleId(process.roleId);
              setSelectedRoundId(process.roundId);
              setView('upload');
            }}
          />
        )}
        {view === 'upload' && (
          <UploadView
            companies={companies}
            defaultCompanyId={selectedCompanyId}
            defaultRoleId={selectedRoleId}
            onDone={async (result) => {
              setSelectedCompanyId(result.companyId);
              setSelectedRoleId(result.roleId);
              setSelectedRoundId(result.roundId);
              await refresh();
              await refreshExperiences(result.companyId, result.roleId, result.roundId);
              showToast('面经已收入你的求职弹药库');
              setView('company');
            }}
          />
        )}
        {view === 'profile' && profile && <ProfileView profile={profile} refresh={refresh} showToast={showToast} />}
        {view === 'offers' && profile && <OfferCompareView profile={profile} showToast={showToast} refreshKey={offerRefreshKey} setRefreshKey={setOfferRefreshKey} />}
        <div className={`view-pane ${view === 'interview' ? 'active' : ''}`}>
          <InterviewView companies={companies} profile={profile} showToast={showToast} refresh={refresh} />
        </div>
      </main>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function NavButton({ active, icon, label, onClick }) {
  return (
    <button className={`nav-button ${active ? 'active' : ''}`} onClick={onClick}>
      {React.cloneElement(icon, { size: 20 })}
      <span>{label}</span>
    </button>
  );
}

function HomeView({ companies, query, setQuery, startTracking }) {
  return (
    <>
      <header className="topbar">
        <div>
          <p className="eyebrow">公司广场</p>
          <h1>先选公司，再选岗位，看这条路怎么走</h1>
        </div>
        <div className="searchbox">
          <Search size={18} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="搜公司、职位、城市或行业" />
        </div>
      </header>
      <section className="company-grid">
        {companies.map((company) => <CompanyCard key={company.id} company={company} startTracking={startTracking} />)}
      </section>
    </>
  );
}

function CompanyCard({ company, startTracking }) {
  const [roleId, setRoleId] = useState(company.roles[0]?.id || '');
  const role = company.roles.find((item) => item.id === roleId) || company.roles[0];
  useEffect(() => {
    if (!company.roles.some((item) => item.id === roleId)) setRoleId(company.roles[0]?.id || '');
  }, [company.id]);
  return (
    <article className="company-card">
      <div className="company-card-head">
        <div>
          <h2>{company.name}</h2>
          <p>{company.industry}</p>
        </div>
        <Difficulty value={company.difficulty} />
      </div>
      <p className="company-summary">{company.summary}</p>
      <select className="card-role-select" value={role?.id || ''} onChange={(e) => setRoleId(e.target.value)}>
        {company.roles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <div className="card-flow-preview">
        {(role?.rounds || []).slice(0, 6).map((round, index) => (
          <span key={round.id}>{index + 1}. {round.name}</span>
        ))}
      </div>
      <div className="card-bottom">
        <span>{company.city}</span>
        <button className="secondary-action compact-button" onClick={() => startTracking(company, role?.id)}>
          加入流程地图
          <ChevronRight size={16} />
        </button>
      </div>
    </article>
  );
}

function Difficulty({ value }) {
  return (
    <div className="difficulty" title={`难度 ${value}/5`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star key={index} size={14} fill={index < value ? 'currentColor' : 'none'} />
      ))}
    </div>
  );
}

function ProcessMapView({ processes, selectedProcessId, setSelectedProcessId, experiences, onFavorite, updateRound, removeProcess, goUpload }) {
  const process = processes.find((item) => item.id === selectedProcessId) || processes[0];
  const role = process?.role;
  const round = role?.rounds.find((item) => item.id === process.roundId) || role?.rounds[0];
  if (!process) {
    return (
      <section className="process-empty-stage" aria-label="流程地图空状态">
        <div className="ghost-track">
          {['筛选', '笔试', '一面', '复面', 'HR'].map((item, index) => (
            <span key={item} style={{ '--i': index }}>{item}</span>
          ))}
        </div>
      </section>
    );
  }
  return (
    <>
      <header className="topbar compact">
        <div>
          <p className="eyebrow">流程地图</p>
          <h1>进行中的面试流程</h1>
          <p className="muted">可以同时追踪多家公司、多岗位流程；这里只显示你主动加入的流程。</p>
        </div>
        <button className="primary-action" onClick={() => goUpload(process)}><Upload size={18} />上传这轮面经</button>
      </header>
      <div className="process-tabs">
        {processes.map((item) => (
          <button key={item.id} className={item.id === process.id ? 'active' : ''} onClick={() => setSelectedProcessId(item.id)}>
            <strong>{item.companyName}</strong>
            <span>{item.roleName}</span>
          </button>
        ))}
        <button className="secondary-action compact-button" onClick={() => removeProcess(process.id)}>结束追踪</button>
      </div>
      <section className="process-band">
        {(role?.rounds || []).map((item, index) => (
          <React.Fragment key={item.id}>
            <button className={`process-node ${process.roundId === item.id ? 'active' : ''}`} onClick={() => updateRound(process, item.id)}>
              <span>{index + 1}</span>
              <strong>{item.name}</strong>
              <small>{item.focus}</small>
            </button>
            {index < role.rounds.length - 1 && <div className="process-line" />}
          </React.Fragment>
        ))}
      </section>
      <section className="split-layout">
        <div className="round-panel">
          <p className="eyebrow">{process.companyName} · {process.roleName}</p>
          <p className="eyebrow">当前节点</p>
          <h2>{round?.name}</h2>
          <p>{round?.focus}</p>
          <div className="role-list"><span>{role?.name}</span></div>
        </div>
        <ExperienceList experiences={experiences} onFavorite={onFavorite} emptyText="这个岗位节点还没有更多面经，第一篇就等你了。" />
      </section>
    </>
  );
}

function ExperienceList({ experiences, onFavorite, emptyText }) {
  return (
    <div className="experience-list">
      <div className="section-title"><MessageSquareText size={20} /><h2>面试经验</h2></div>
      {experiences.length === 0 && <div className="empty">{emptyText}</div>}
      {experiences.map((item) => (
        <article className="experience-card" key={item.id}>
          <div className="experience-head">
            <div>
              <h3>{item.title}</h3>
              <p>{item.companyName} · {item.roleName} · {item.roundName}</p>
            </div>
            <button className={`icon-button ${item.favorite ? 'liked' : ''}`} onClick={() => onFavorite(item.id)} title="收藏">
              <Heart size={18} fill={item.favorite ? 'currentColor' : 'none'} />
            </button>
          </div>
          <p>{item.content}</p>
          {item.filePath && <div className="attachment"><Paperclip size={16} /><span>{item.fileType || '附件'} 已保存到本地上传目录</span></div>}
        </article>
      ))}
    </div>
  );
}

function UploadView({ companies, defaultCompanyId, defaultRoleId, onDone }) {
  const [companyId, setCompanyId] = useState(defaultCompanyId || companies[0]?.id || '');
  const [customCompany, setCustomCompany] = useState('');
  const company = companies.find((item) => item.id === companyId) || companies[0];
  const [roleId, setRoleId] = useState(defaultRoleId || company?.roles[0]?.id || '');
  const [customRole, setCustomRole] = useState('');
  const role = company?.roles.find((item) => item.id === roleId) || company?.roles[0];
  const [roundId, setRoundId] = useState(role?.rounds[0]?.id || '');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [file, setFile] = useState(null);
  const [platform, setPlatform] = useState('小红书');
  const [sourceUrl, setSourceUrl] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [summarizing, setSummarizing] = useState(false);

  useEffect(() => {
    if (companyId === CUSTOM) return;
    const nextRole = company?.roles.find((item) => item.id === roleId) || company?.roles[0];
    if (nextRole && nextRole.id !== roleId) setRoleId(nextRole.id);
    if (nextRole && !nextRole.rounds.some((round) => round.id === roundId)) setRoundId(nextRole.rounds[0]?.id || '');
  }, [companyId, roleId, companies]);

  async function chooseFile() {
    const picked = await api.uploadFile({ title: '选择录音、视频、文字面经或附件' });
    if (picked) setFile(picked);
  }

  async function summarizePlatformText() {
    if (!sourceText.trim()) return;
    setSummarizing(true);
    const result = await api.summarizeExperience({ platform, url: sourceUrl, text: sourceText });
    if (result.ok) {
      setTitle(result.title || title || '平台面经提炼');
      setContent(result.content || content);
    } else {
      setContent(`平台面经提炼失败：${result.error}`);
    }
    setSummarizing(false);
  }

  async function openSourceUrl() {
    const url = sourceUrl.trim() || 'https://www.xiaohongshu.com/search_result?keyword=%E9%9D%A2%E8%AF%95%E7%BB%8F%E9%AA%8C';
    await api.openUrl(url);
  }

  async function submit(event) {
    event.preventDefault();
    if (!title.trim()) return;
    const result = await api.createExperience({
      companyId: companyId === CUSTOM ? '' : companyId,
      companyName: companyId === CUSTOM ? customCompany : company?.name,
      roleId: roleId === CUSTOM ? '' : roleId,
      roleName: roleId === CUSTOM || companyId === CUSTOM ? customRole : role?.name,
      roundId: companyId === CUSTOM || roleId === CUSTOM ? 'resume' : roundId,
      title,
      content,
      filePath: file?.path || '',
      fileType: file?.type || ''
    });
    onDone(result);
  }

  return (
    <>
      <header className="topbar compact">
        <div><p className="eyebrow">上传面经</p><h1>把刚打完的仗记下来</h1></div>
      </header>
      <form className="form-surface" onSubmit={submit}>
        <label>
          公司
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
            {companies.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
            <option value={CUSTOM}>自定义公司</option>
          </select>
        </label>
        {companyId === CUSTOM && <label>自定义公司名<input value={customCompany} onChange={(e) => setCustomCompany(e.target.value)} placeholder="例如：某独角兽公司" /></label>}
        {companyId !== CUSTOM && (
          <label>
            岗位
            <select value={roleId} onChange={(e) => setRoleId(e.target.value)}>
              {company?.roles.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
              <option value={CUSTOM}>自定义岗位</option>
            </select>
          </label>
        )}
        {(companyId === CUSTOM || roleId === CUSTOM) && <label>自定义岗位名<input value={customRole} onChange={(e) => setCustomRole(e.target.value)} placeholder="例如：商业分析实习生" /></label>}
        {companyId !== CUSTOM && roleId !== CUSTOM && (
          <label>
            面试轮次
            <select value={roundId} onChange={(e) => setRoundId(e.target.value)}>
              {role?.rounds.map((round) => <option value={round.id} key={round.id}>{round.name}</option>)}
            </select>
          </label>
        )}
        <label>标题<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如：一面被追问项目稳定性" /></label>
        <div className="platform-import wide">
          <div className="section-title"><Sparkles size={18} /><h2>平台面经提炼</h2></div>
          <div className="import-grid">
            <label>来源平台<input value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="小红书 / 牛客 / 脉脉" /></label>
            <label>来源链接<input value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} placeholder="可选，粘贴帖子链接" /></label>
          </div>
          <label>原始材料<textarea value={sourceText} onChange={(e) => setSourceText(e.target.value)} placeholder="粘贴你有权使用的面经文字，AI 会提炼改写后填入下方标题和内容。" /></label>
          <div className="import-actions">
            <button type="button" className="secondary-action" onClick={openSourceUrl}><ExternalLink size={18} />打开网页登录</button>
            <button type="button" className="secondary-action" onClick={summarizePlatformText} disabled={summarizing}>
              <Sparkles size={18} />
              {summarizing ? '提炼中...' : '用 AI 提炼为面经'}
            </button>
          </div>
        </div>
        <label className="wide">文字内容<textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="记录问题、追问、答得好的地方和翻车现场。" /></label>
        <div className="file-picker wide">
          <button type="button" className="secondary-action" onClick={chooseFile}><Paperclip size={18} />选择录音 / 视频 / 文档</button>
          <span>{file ? file.name : '还没有选择附件'}</span>
        </div>
        <button className="primary-action wide" type="submit"><FilePlus2 size={18} />保存面经</button>
      </form>
    </>
  );
}

function ProfileView({ profile, refresh, showToast }) {
  const [draft, setDraft] = useState(profile);
  const [analysis, setAnalysis] = useState('');
  const [loading, setLoading] = useState(false);
  const [showGrade, setShowGrade] = useState(false);

  useEffect(() => setDraft(profile), [profile]);

  async function chooseAvatar() {
    const picked = await api.uploadFile({ title: '选择头像', filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg'] }] });
    if (picked) setDraft((old) => ({ ...old, avatarPath: picked.path }));
  }

  async function chooseResume() {
    const picked = await api.uploadFile({ title: '选择简历', filters: [{ name: 'Resume', extensions: ['pdf', 'doc', 'docx'] }] });
    if (picked) setDraft((old) => ({ ...old, resumePath: picked.path }));
  }

  async function chooseOfferProof() {
    const picked = await api.uploadFile({ title: '上传 Offer 认证资料', filters: [{ name: 'Proof', extensions: ['pdf', 'doc', 'docx', 'png', 'jpg', 'jpeg'] }] });
    if (picked) setDraft((old) => ({ ...old, offerProofPath: picked.path, offerCount: Math.max(1, Number(old.offerCount || 0)) }));
  }

  async function save() {
    await api.saveProfile(draft);
    await refresh();
    showToast('求职档案已更新');
  }

  async function analyze() {
    setLoading(true);
    const result = await api.aiAnalyze();
    setAnalysis(result.content);
    setLoading(false);
  }

  return (
    <>
      <header className="topbar compact">
        <div className="profile-title">
          <div className="avatar">{draft.avatarPath ? <img src={fileUrl(draft.avatarPath)} alt="头像" /> : <UserRound size={34} />}</div>
          <div>
            <p className="eyebrow">个人中心</p>
            <h1>{profile.grade.name}</h1>
            <p className="muted">{profile.grade.hint}</p>
          </div>
        </div>
        <div className="stats-row">
          <Stat label="面经" value={profile.expCount} />
          <Stat label="Offer" value={profile.offerCount} />
          <Stat label="模拟面试" value={profile.interviewCount || 0} />
          <Stat label="平均通过率" value={`${profile.avgPassRate || 0}%`} />
          <button className="stat clickable" onClick={() => setShowGrade(true)}><strong>Lv.{profile.grade.level}</strong><span>等级进度</span></button>
        </div>
      </header>
      <section className="profile-grid">
        <div className="form-surface profile-form">
          <label>用户名<input value={draft.name || ''} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
          <div className="file-picker"><button type="button" className="secondary-action" onClick={chooseAvatar}><ImagePlus size={18} />设置头像</button><span>{draft.avatarPath ? '头像已保存' : '未设置头像'}</span></div>
          <label>目标职位<input value={draft.targetRole || ''} onChange={(e) => setDraft({ ...draft, targetRole: e.target.value })} /></label>
          <label>目标城市<input value={draft.targetCity || ''} onChange={(e) => setDraft({ ...draft, targetCity: e.target.value })} /></label>
          <label>求职状态<input value={draft.status || ''} onChange={(e) => setDraft({ ...draft, status: e.target.value })} /></label>
          <label>已认证 Offer 数<input type="number" min="0" value={draft.offerCount || 0} onChange={(e) => setDraft({ ...draft, offerCount: e.target.value })} /></label>
          <label className="wide">BG<textarea value={draft.bg || ''} onChange={(e) => setDraft({ ...draft, bg: e.target.value })} /></label>
          <label className="wide">技能关键词<textarea value={draft.skills || ''} onChange={(e) => setDraft({ ...draft, skills: e.target.value })} /></label>
          <label className="wide">目标公司<textarea value={draft.targetCompanies || ''} onChange={(e) => setDraft({ ...draft, targetCompanies: e.target.value })} /></label>
          <div className="file-picker wide"><button type="button" className="secondary-action" onClick={chooseResume}><Paperclip size={18} />上传简历</button><span>{draft.resumePath ? '简历已保存到本地' : '未上传简历'}</span></div>
          <div className="file-picker wide"><button type="button" className="secondary-action" onClick={chooseOfferProof}><Trophy size={18} />上传 Offer 认证资料</button><span>{draft.offerProofPath ? 'Offer 资料已保存，可计入认证数' : '未上传认证资料'}</span></div>
          <button className="primary-action wide" type="button" onClick={save}>保存档案</button>
        </div>
        <div className="analysis-panel">
          <div className="section-title"><ChartNoAxesCombined size={20} /><h2>AI 求职分析</h2></div>
          <button className="primary-action" onClick={analyze} disabled={loading}><Sparkles size={18} />{loading ? '分析中...' : '生成分析'}</button>
          <pre>{analysis || '点击生成后，AI 会结合你的 BG、目标公司、Offer、面经数量、收藏和兴趣公司给出建议。'}</pre>
          <div className="interest-list"><strong>最感兴趣公司</strong>{(profile.interestCompanies || []).map((item) => <span key={item.name}>{item.name} · {item.count}</span>)}</div>
        </div>
      </section>
      <section className="interview-summary-panel">
        <div className="section-title"><History size={20} /><h2>AI 面试总结</h2></div>
        {(!profile.interviewSessions || profile.interviewSessions.length === 0) && <div className="empty">完成一场 AI 面试后，复盘、模拟通过率和历史记录会出现在这里。</div>}
        <div className="summary-list">
          {(profile.interviewSessions || []).map((item) => (
            <article className="summary-card" key={item.id}>
              <div>
                <h3>{item.companyName || '未指定公司'} · {item.roleName || '未指定岗位'}</h3>
                <p>{item.summary}</p>
              </div>
              <strong>{item.passRate}%</strong>
            </article>
          ))}
        </div>
      </section>
      {showGrade && <GradeModal grade={profile.grade} onClose={() => setShowGrade(false)} />}
    </>
  );
}

function GradeModal({ grade, onClose }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="section-title"><Sparkles size={20} /><h2>等级升级进度</h2></div>
        <h3>{grade.name} · Lv.{grade.level}</h3>
        <div className="progress"><span style={{ width: `${grade.progress}%` }} /></div>
        <p className="muted">{grade.level === grade.maxLevel ? '已经满级，继续收集 Offer 和面经就是纯爽局。' : `距离下一等级约 ${grade.nextScore - grade.score} 分。`}</p>
        <div className="requirement-list">
          {grade.requirements.map((item) => (
            <div key={item.label}><strong>{item.label}</strong><span>{item.value} / {item.target}</span></div>
          ))}
        </div>
        <button className="primary-action" onClick={onClose}>知道了</button>
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return <div className="stat"><strong>{value}</strong><span>{label}</span></div>;
}

const emptyOffer = {
  company: '',
  role: '',
  city: '',
  baseSalary: '',
  bonus: '',
  stock: '',
  signingBonus: '',
  totalPackage: '',
  benefits: '',
  workHours: '',
  remotePolicy: '',
  growth: '',
  stability: '',
  team: '',
  commute: '',
  deadline: '',
  notes: ''
};

const offerFields = [
  ['company', '公司'],
  ['role', '职位'],
  ['city', '城市'],
  ['baseSalary', '基本薪资'],
  ['bonus', '奖金'],
  ['stock', '股票/期权'],
  ['signingBonus', '签字费'],
  ['totalPackage', '总包'],
  ['benefits', '福利待遇'],
  ['workHours', '工作强度'],
  ['remotePolicy', '远程/通勤'],
  ['growth', '成长空间'],
  ['stability', '稳定性'],
  ['team', '团队/老板'],
  ['commute', '通勤成本'],
  ['deadline', '决策截止'],
  ['notes', '其他备注']
];

function OfferCompareView({ showToast, refreshKey, setRefreshKey }) {
  const [offers, setOffers] = useState([]);
  const [draft, setDraft] = useState(emptyOffer);
  const [analysis, setAnalysis] = useState('');
  const [loading, setLoading] = useState(false);

  async function loadOffers() {
    setOffers(await api.listOffers());
  }

  useEffect(() => {
    loadOffers();
  }, [refreshKey]);

  function editOffer(offer) {
    setDraft({ ...emptyOffer, ...offer });
  }

  async function saveOffer(event) {
    event.preventDefault();
    if (!draft.company.trim()) return;
    const result = await api.saveOffer(draft);
    setOffers(result.offers || []);
    setDraft(emptyOffer);
    setRefreshKey((value) => value + 1);
    showToast('Offer 已保存');
  }

  async function analyzeOffers() {
    setLoading(true);
    const result = await api.analyzeOffers();
    setLoading(false);
    setAnalysis(result.content);
    if (result.ok) setOffers(result.offers || offers);
  }

  return (
    <>
      <header className="topbar compact">
        <div>
          <p className="eyebrow">Offer 对比</p>
          <h1>把待遇、成长和生活成本放到一张表里</h1>
          <p className="muted">AI 会结合你的目标职位、城市、BG、求职状态和偏好做匹配度分析。</p>
        </div>
        <button className="primary-action" onClick={analyzeOffers} disabled={loading || offers.length === 0}><Sparkles size={18} />{loading ? '分析中...' : 'AI 分析匹配度'}</button>
      </header>

      <section className="offer-layout">
        <form className="offer-form" onSubmit={saveOffer}>
          {offerFields.map(([key, label]) => (
            <label key={key} className={key === 'notes' || key === 'benefits' ? 'wide' : ''}>
              {label}
              {key === 'notes' || key === 'benefits' ? (
                <textarea value={draft[key] || ''} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
              ) : (
                <input value={draft[key] || ''} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} />
              )}
            </label>
          ))}
          <button className="primary-action wide" type="submit"><FilePlus2 size={18} />保存 Offer</button>
        </form>

        <div className="offer-analysis">
          <div className="section-title"><ChartNoAxesCombined size={20} /><h2>AI 匹配分析</h2></div>
          <pre>{analysis || '保存至少一个 Offer 后，点击 AI 分析匹配度。分析会综合薪资、成长、稳定性、城市、通勤、团队和你的个人档案。'}</pre>
        </div>
      </section>

      <section className="offer-table-wrap">
        <table className="offer-table">
          <thead>
            <tr>
              <th>公司</th>
              <th>职位</th>
              <th>城市</th>
              <th>总包</th>
              <th>基本薪资</th>
              <th>奖金</th>
              <th>股票/期权</th>
              <th>福利</th>
              <th>工作强度</th>
              <th>成长</th>
              <th>稳定性</th>
              <th>通勤</th>
              <th>截止</th>
              <th>匹配度</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {offers.length === 0 && <tr><td colSpan="15">还没有 Offer，先填一条试试。</td></tr>}
            {offers.map((offer) => (
              <tr key={offer.id}>
                <td>{offer.company}</td>
                <td>{offer.role}</td>
                <td>{offer.city}</td>
                <td>{offer.totalPackage}</td>
                <td>{offer.baseSalary}</td>
                <td>{offer.bonus}</td>
                <td>{offer.stock}</td>
                <td>{offer.benefits}</td>
                <td>{offer.workHours}</td>
                <td>{offer.growth}</td>
                <td>{offer.stability}</td>
                <td>{offer.commute}</td>
                <td>{offer.deadline}</td>
                <td><strong>{offer.matchScore ? `${offer.matchScore}%` : '-'}</strong></td>
                <td><button className="secondary-action compact-button" onClick={() => editOffer(offer)}>编辑</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

function InterviewView({ companies, profile, showToast, refresh }) {
  const [companyId, setCompanyId] = useState(companies[0]?.id || '');
  const company = companies.find((c) => c.id === companyId) || companies[0];
  const [roleId, setRoleId] = useState(company?.roles[0]?.id || '');
  const [apiKey, setApiKey] = useState('');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [recorder, setRecorder] = useState(null);
  const [audioDataUrl, setAudioDataUrl] = useState('');
  const [audioFilePath, setAudioFilePath] = useState('');
  const [audioName, setAudioName] = useState('');
  const [audioLoading, setAudioLoading] = useState('');
  const [audioNote, setAudioNote] = useState('');
  const [interviewLanguage, setInterviewLanguage] = useState('zh');

  useEffect(() => {
    if (!companyId && companies[0]?.id) {
      setCompanyId(companies[0].id);
      return;
    }
    const role = company?.roles.find((item) => item.id === roleId) || company?.roles[0];
    if (role && role.id !== roleId) setRoleId(role.id);
  }, [companyId, companies]);

  async function saveKey() {
    if (!apiKey.trim()) return;
    await api.saveApiKey(apiKey);
    setApiKey('');
    showToast('MiMo API Key 已保存');
  }

  async function start() {
    const role = company?.roles.find((item) => item.id === roleId);
    setMessages([]);
    setAudioNote('');
    setLoading(true);
    const result = await api.aiChat({ companyId, roleId, roleName: role?.name, profileBg: profile?.bg || '', interviewLanguage, start: true });
    setMessages([{ role: 'assistant', content: result.content }]);
    setLoading(false);
  }

  async function send(event) {
    event.preventDefault();
    if (!input.trim()) return;
    const next = [...messages, { role: 'user', content: input }];
    setMessages(next);
    setInput('');
    setLoading(true);
    const result = await api.aiChat({ companyId, roleId, interviewLanguage, messages: next });
    setMessages([...next, { role: 'assistant', content: result.content }]);
    setLoading(false);
  }

  async function finishInterview() {
    if (!messages.length) return;
    setLoading(true);
    const role = company?.roles.find((item) => item.id === roleId);
    const result = await api.finishInterview({ companyId, roleId, companyName: company?.name, roleName: role?.name, messages });
    setLoading(false);
    if (result.ok) {
      showToast(`已复盘，本场模拟通过率 ${result.passRate}%`);
      await refresh();
    } else {
      showToast(result.content || '复盘失败');
    }
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia) {
      showToast('当前环境不支持录音');
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const mimeType = MediaRecorder.isTypeSupported('audio/ogg;codecs=opus') ? 'audio/ogg;codecs=opus' : '';
    const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks = [];
    mediaRecorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    mediaRecorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      const blob = new Blob(chunks, { type: mediaRecorder.mimeType || 'audio/ogg' });
      setAudioDataUrl(await blobToDataUrl(blob));
      setAudioFilePath('');
      setAudioName(`录音回答 ${Math.round(blob.size / 1024)}KB`);
      setRecorder(null);
    };
    mediaRecorder.start();
    setRecorder(mediaRecorder);
  }

  function stopRecording() {
    if (recorder && recorder.state !== 'inactive') recorder.stop();
  }

  async function chooseAudio() {
    const picked = await api.uploadFile({
      title: '选择一段面试语音',
      filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'flac', 'm4a', 'ogg'] }]
    });
    if (!picked) return;
    setAudioDataUrl('');
    setAudioFilePath(picked.path);
    setAudioName(picked.name);
  }

  async function transcribeAudio() {
    if (!audioDataUrl && !audioFilePath) return;
    setAudioLoading('transcribe');
    const result = await api.aiAudio({ mode: 'transcribe', language: interviewLanguage, dataUrl: audioDataUrl, filePath: audioFilePath });
    if (result.ok) setInput((old) => [old, result.content].filter(Boolean).join('\n'));
    else setAudioNote(result.content);
    setAudioLoading('');
  }

  async function analyzeAudio() {
    if (!audioDataUrl && !audioFilePath) return;
    setAudioLoading('analyze');
    const result = await api.aiAudio({ mode: 'analyze', language: interviewLanguage, dataUrl: audioDataUrl, filePath: audioFilePath });
    setAudioNote(result.content);
    setAudioLoading('');
  }

  return (
    <>
      <header className="topbar compact">
        <div><p className="eyebrow">AI 面试</p><h1>文字 / 语音模拟面试间</h1></div>
        <div className="interview-controls">
          <select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>{companies.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <select value={roleId} onChange={(e) => setRoleId(e.target.value)}>{company?.roles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <select value={interviewLanguage} onChange={(e) => setInterviewLanguage(e.target.value)}>
            <option value="zh">中文面试</option>
            <option value="en">English Interview</option>
          </select>
          <button className="primary-action" onClick={start} disabled={loading}><Bot size={18} />开面</button>
          <button className="secondary-action" onClick={finishInterview} disabled={loading || messages.length < 2}><History size={18} />结束复盘</button>
        </div>
      </header>
      <div className="api-key-row">
        <KeyRound size={18} />
        <input value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="粘贴有效 MiMo API Key，保存后再使用 AI 功能" />
        <button className="secondary-action" onClick={saveKey}>保存 Key</button>
      </div>
      <section className="chat-panel">
        <div className="chat-log">
          {messages.length === 0 && (
            <div className="interviewer-empty">
              <img src={aiInterviewer} alt="AI 模拟面试官" />
              <div>
                <p className="eyebrow">模拟面试官待机中</p>
                <h2>选好公司和岗位，点击“开面”。</h2>
                <p>也可以先录一段回答，用转文字或语音分析热热身。</p>
              </div>
            </div>
          )}
          {messages.length > 0 && (
            <div className="interviewer-mini">
              <img src={aiInterviewer} alt="AI 模拟面试官" />
              <span>面试官在线</span>
            </div>
          )}
          {messages.map((message, index) => <div className={`bubble ${message.role}`} key={`${message.role}-${index}`}>{message.content}</div>)}
          {loading && <div className="loading-line">正在等待回应...</div>}
        </div>
        <div className="voice-tools">
          <button type="button" className="secondary-action" onClick={recorder ? stopRecording : startRecording}>
            {recorder ? <Square size={18} /> : <Mic size={18} />}
            {recorder ? '停止录音' : '语音回答'}
          </button>
          <button type="button" className="secondary-action" onClick={chooseAudio} disabled={!!audioLoading}><FileAudio size={18} />选择音频转文字</button>
          <span>{audioName || '支持录音后转文字，也可单独做语音回答分析'}</span>
          <button type="button" className="secondary-action" onClick={transcribeAudio} disabled={(!audioDataUrl && !audioFilePath) || !!audioLoading}>转文字</button>
          <button type="button" className="secondary-action" onClick={analyzeAudio} disabled={(!audioDataUrl && !audioFilePath) || !!audioLoading}>语音分析</button>
        </div>
        {audioNote && <pre className="audio-note">{audioNote}</pre>}
        <form className="chat-input" onSubmit={send}>
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="输入你的回答" />
          <button className="icon-button send" type="submit" title="发送"><Send size={19} /></button>
        </form>
      </section>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
