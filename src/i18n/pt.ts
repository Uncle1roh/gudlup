/* Portuguese (pt-BR) dictionary. Keys are the English source strings. */

export const PT: Record<string, string> = {
  /* ---- library (self-service catalog) + therapist-written pathway ---- */
  'Library': 'Biblioteca',
  'Audio sessions to use on your own, whenever they help.': 'Áudios para usar por conta própria, quando ajudarem.',
  'Choose one for me': 'Escolha por mim',
  'Three questions and we pick the audio for right now': 'Três perguntas e escolhemos o áudio para agora',
  'Search — a flight, a meeting, the night…': 'Buscar — um voo, uma reunião, a noite…',
  '{n} results': '{n} resultados',
  'Nothing with that name yet.': 'Ainda nada com esse nome.',
  'The library is being prepared — your therapist’s pathway is on the home screen.': 'A biblioteca está sendo preparada — o percurso do seu terapeuta está na tela inicial.',
  'These audio sessions support general wellbeing. They are not a treatment and do not replace care from a health professional. If you are following a pathway, you will find it on the home screen.': 'Estes áudios apoiam o bem-estar geral. Não são tratamento e não substituem o cuidado de um profissional de saúde. Se você segue um percurso, ele está na tela inicial.',
  'The library has no audio to suggest yet.': 'A biblioteca ainda não tem áudio para sugerir.',
  'Could not reach the library — pick an audio yourself.': 'Não foi possível abrir a biblioteca — escolha um áudio.',
  'We pick the audio from the library.': 'Escolhemos o áudio na biblioteca.',
  'Browse the library': 'Ver a biblioteca',
  'Audio sessions for a specific moment — pick one, or let us choose': 'Áudios para um momento específico — escolha um, ou deixe conosco',
  'from the library': 'da biblioteca',
  'week {n}': 'semana {n}',
  '{done} of {total} sessions of your pathway': '{done} de {total} sessões do seu percurso',
  'From your therapist': 'Do seu terapeuta',
  'Pathway complete': 'Percurso concluído',
  'You finished all {n} sessions. Book a session to review it together and set the next one.': 'Você concluiu as {n} sessões. Agende um atendimento para rever juntos e definir o próximo.',
  'Build your pathway with a therapist': 'Monte seu percurso com um terapeuta',
  'In the first session your therapist writes the three-month pathway you will follow here.': 'Na primeira sessão o terapeuta escreve o percurso de três meses que você seguirá aqui.',

  /* ---- library shelves (authored in Italian in data/library.ts) ---- */
  'Prima di un momento importante': 'Antes de um momento importante',
  'Da ascoltare poco prima': 'Para ouvir pouco antes',
  'Ritrovare la calma': 'Recuperar a calma',
  'Quando serve rallentare': 'Quando é preciso desacelerar',
  'Staccare la spina': 'Desligar',
  'Chiudere e lasciare andare': 'Fechar o dia e soltar',
  'Riposo e notte': 'Descanso e noite',
  'Per la sera e i risvegli': 'Para a noite e os despertares',
  'Concentrazione': 'Concentração',
  'Per rientrare in quello che stai facendo': 'Para voltar ao que você está fazendo',
  'Rimettersi in moto': 'Voltar a se mover',
  'Quando la spinta manca': 'Quando falta impulso',

  /* ---- common ---- */
  'Loading…': 'Carregando…',
  'Loading': 'Carregando',
  'Sign out': 'Sair',
  'Back': 'Voltar',
  'Back to home': 'Voltar ao início',
  'Done': 'Concluído',

  /* ---- auth ---- */
  'Administrator access': 'Acesso do administrador',
  'Commercial access': 'Acesso comercial',
  'Employer access': 'Acesso do empregador',
  'Clinician access': 'Acesso do clínico',
  'Welcome': 'Bem-vindo',
  'Sign in to the admin console': 'Entre no console de administração',
  'Sign in to the employer dashboard': 'Entre no painel do empregador',
  'Create your account': 'Crie sua conta',
  'Sign in to continue': 'Entre para continuar',
  'Email': 'Email',
  'Password': 'Senha',
  'Full name': 'Nome completo',
  'CRP / CFP registration': 'Registro CRP / CFP',
  'Your name': 'Seu nome',
  /* o que falta em cada campo */
  'required': 'obrigatório',
  'Enter your email address.': 'Informe seu e-mail.',
  'Enter your password.': 'Informe sua senha.',
  'Enter your date of birth.': 'Informe sua data de nascimento.',
  'Finish your date of birth — day, month and year.': 'Complete a data de nascimento: dia, mês e ano.',
  'Check the year — that date of birth is not possible.': 'Confira o ano: essa data de nascimento não é possível.',
  'Choose where you live.': 'Escolha onde você mora.',
  'Enter your name.': 'Informe seu nome.',
  'Enter your full name.': 'Informe seu nome completo.',
  'Enter your registration number.': 'Informe seu número de registro.',
  /* O cadastro do terapeuta acontece todo na porta (owner, 2026-12-03):
     a tela de trás não pede mais nome e e-mail de novo. */
  'Choose the region you are registered in.': 'Escolha a região do seu registro.',
  'Enter your GLCP certification number.': 'Informe seu número de certificação GLCP.',
  'Attach your professional certificate.': 'Anexe seu certificado profissional.',
  'Confirm the declaration to continue.': 'Confirme a declaração para continuar.',
  'Insurance expiry date (optional)': 'Vencimento do seguro (opcional)',
  'Insurer and policy number (optional)': 'Seguradora e número da apólice (opcional)',
  'Enter the company code.': 'Informe o código da empresa.',
  'Choose how the audio should address you.': 'Escolha como o áudio deve falar com você.',
  'Fill in the fields marked above to continue.': 'Preencha os campos marcados acima para continuar.',
  'Please wait…': 'Aguarde…',
  'Create account': 'Criar conta',
  'Sign in': 'Entrar',
  'Have an account? Sign in': 'Já tem uma conta? Entre',
  'New here? Create an account': 'Novo por aqui? Crie uma conta',
  'Create an account': 'Criar uma conta',
  'Demo mode — any email & password works. Tap {action}.': 'Modo demo — qualquer email e senha funciona. Toque em {action}.',
  'Clinician accounts start unverified — credentialing is reviewed before patient sessions.': 'Contas de clínicos começam não verificadas — o credenciamento é revisado antes das sessões com pacientes.',

  /* ---- welcome ---- */
  'Where transformation becomes listening.': 'Onde a transformação vira escuta.',
  'A few minutes of guided sound to help your nervous system settle.': 'Alguns minutos de som guiado para ajudar seu sistema nervoso a se acalmar.',
  'Continue with Apple': 'Continuar com a Apple',
  'Continue with Google': 'Continuar com o Google',
  'Use email instead': 'Usar email',

  /* ---- stereo check ---- */
  'Headphones': 'Fones de ouvido',
  'Put on your headphones': 'Coloque seus fones de ouvido',
  'goodloop uses sound that moves between your ears. Tap each side to check it reaches the right one.': 'A goodloop usa som que se move entre seus ouvidos. Toque em cada lado para verificar se ele chega ao ouvido certo.',
  'Left ear': 'Ouvido esquerdo',
  'Right ear': 'Ouvido direito',
  'For the full effect, wired headphones work best. You can continue either way.': 'Para o efeito completo, fones com fio funcionam melhor. Você pode continuar de qualquer forma.',
  'Sounds right — continue': 'Está certo — continuar',
  'I only hear one side': 'Só ouço um lado',

  /* ---- micro intake ---- */
  'How are you feeling right now?': 'Como você está se sentindo agora?',
  'Tap the face that fits.': 'Toque na carinha que combina.',
  'Calm': 'Calma',
  'Energy': 'Energia',
  'Focus': 'Foco',
  'Sleep': 'Sono',
  'What are you looking for?': 'O que você está buscando?',
  "We'll tune the session to it.": 'Vamos ajustar a sessão para isso.',
  'How much time do you have?': 'Quanto tempo você tem?',
  'Your first session is a 6-minute taster — you can choose longer ones later.': 'Sua primeira sessão é uma amostra de 6 minutos — depois você pode escolher sessões mais longas.',
  'min': 'min',
  'I agree to how my data is handled.': 'Concordo com o tratamento dos meus dados.',
  'Read the privacy terms': 'Leia os termos de privacidade',
  'Start my first session': 'Começar minha primeira sessão',

  /* ---- player ---- */
  "Find a comfortable position. Close your eyes when you're ready.": 'Encontre uma posição confortável. Feche os olhos quando estiver pronto.',
  'Begin': 'Começar',
  'Placeholder ambient audio — real guided voice is produced separately.': 'Áudio ambiente provisório — a voz-guia real é produzida separadamente.',
  'Let the sound carry you.': 'Deixe o som te levar.',
  'End session': 'Encerrar sessão',
  'Pause': 'Pausar',
  'Resume': 'Retomar',
  'Intro + Validation': 'Introdução + Validação',
  'Breath + Body Scan': 'Respiração + Body Scan',
  'Exploration': 'Exploração',
  'Processing': 'Processamento',
  'Integration': 'Integração',
  'Outro + Grounding': 'Encerramento + Grounding',

  /* ---- post session ---- */
  'Well done.': 'Bem feito.',
  'How do you feel now?': 'Como você se sente agora?',
  'more relaxed': 'mais relaxado',
  'change noted': 'variação registrada',
  'Schedule next session': 'Agendar próxima sessão',
  'Save a note': 'Salvar uma nota',
  'Reminder set': 'Lembrete criado',
  'Note saved': 'Nota salva',
  'Continue to app': 'Continuar para o app',

  /* ---- emoji scale ---- */
  'How are you feeling?': 'Como você está se sentindo?',
  'Mood {v} of 5': 'Humor {v} de 5',

  /* ---- app tabs ---- */
  'Session': 'Sessão',
  'Progress': 'Progresso',
  'Profile': 'Perfil',

  /* ---- home ---- */
  'Still up?': 'Ainda acordado?',
  'Good morning': 'Bom dia',
  'Good afternoon': 'Boa tarde',
  'Good evening': 'Boa noite',
  'Ready when you are.': 'Pronto quando você estiver.',
  'Start session': 'Iniciar sessão',
  'Same as last time · {title} · {min} min': 'Como da última vez · {title} · {min} min',
  'For you today': 'Para você hoje',
  'Wind down before sleep': 'Desacelere antes de dormir',
  'A gentle start to the day': 'Um começo de dia suave',
  'Reset your focus': 'Recupere o foco',
  'Ease into the evening': 'Entre com calma na noite',
  'Compose your own': 'Componha a sua sessão',
  'Pick a focus, soundscape & voice': 'Escolha foco, paisagem sonora e voz',
  'Your quarterly check-in is ready': 'Seu check-in trimestral está pronto',
  '2 min · anonymous · helps your workplace improve': '2 min · anônimo · ajuda a melhorar seu ambiente de trabalho',
  'Explore other sessions': 'Explorar outras sessões',

  /* ---- explore ---- */
  'Find a session in two taps.': 'Encontre uma sessão em dois toques.',
  'How do you feel?': 'Como você se sente?',
  'Anxious': 'Ansioso',
  'Stressed': 'Estressado',
  'Low energy': 'Pouca energia',
  "Can't sleep": 'Não consigo dormir',
  'How long?': 'Quanto tempo?',
  'Suggested': 'Sugerida',
  'Start · {n} min': 'Iniciar · {n} min',

  /* ---- progress ---- */
  'Your progress': 'Seu progresso',
  "A quiet record of how far you've come.": 'Um registro silencioso de até onde você chegou.',
  '3-month journey': 'Jornada de 3 meses',
  'Week {n} of {total}': 'Semana {n} de {total}',
  'Building your practice — {n} sessions a week keeps you on track.': 'Construindo sua prática — {n} sessões por semana mantêm você no caminho.',
  'Mood trend': 'Tendência de humor',
  'last {n} sessions': 'últimas {n} sessões',
  'sessions': 'sessões',
  'this month': 'este mês',
  'avg relaxation': 'relaxamento médio',
  'Recent sessions': 'Sessões recentes',
  'Today': 'Hoje',
  'Yesterday': 'Ontem',
  '{n} days ago': 'há {n} dias',
  '1 week ago': 'há 1 semana',
  '{n} weeks ago': 'há {n} semanas',
  'Export my data (PDF)': 'Exportar meus dados (PDF)',
  'Export started': 'Exportação iniciada',

  /* ---- profile ---- */
  'You': 'Você',
  'Signed in with Apple': 'Conectado com a Apple',
  'Reminders': 'Lembretes',
  'A gentle nudge — never a guilt trip, never a streak.': 'Um lembrete gentil — nunca culpa, nunca "streak".',
  'Off': 'Desligados',
  'Daily': 'Diários',
  'Weekly': 'Semanais',
  'Language': 'Idioma',
  'Your data': 'Seus dados',
  'Your health data is yours. Take it or remove it at any time.': 'Seus dados de saúde são seus. Leve-os ou apague-os a qualquer momento.',
  'Delete account & all data': 'Excluir conta e todos os dados',
  'Delete your account and all data? This cannot be undone.': 'Excluir sua conta e todos os dados? Isso não pode ser desfeito.',
  'Deletion requested': 'Exclusão solicitada',

  /* ---- assessment ---- */
  'Thank you': 'Obrigado',
  "Your responses were added to your team's anonymous aggregate. Individual answers are never shown to your employer.": 'Suas respostas foram adicionadas ao agregado anônimo do seu time. Respostas individuais nunca são mostradas ao seu empregador.',
  'Quarterly check-in': 'Check-in trimestral',
  "How's work been?": 'Como anda o trabalho?',
  'Anonymous. Your employer only ever sees aggregated results — never your individual answers.': 'Anônimo. Seu empregador só vê resultados agregados — nunca suas respostas individuais.',
  'Strongly disagree': 'Discordo totalmente',
  'Disagree': 'Discordo',
  'Neutral': 'Neutro',
  'Agree': 'Concordo',
  'Strongly agree': 'Concordo totalmente',
  'Submitting…': 'Enviando…',
  'Submit check-in': 'Enviar check-in',
  'Answer all {total} · {answered}/{total} done': 'Responda todas as {total} · {answered}/{total} concluídas',
  'I face unrealistic time pressures in my work.': 'Enfrento pressões de prazo irreais no meu trabalho.',
  'I have to work very intensively.': 'Preciso trabalhar de forma muito intensa.',
  'Work regularly interferes with my personal life.': 'O trabalho interfere regularmente na minha vida pessoal.',
  'My efforts at work are recognised and valued.': 'Meus esforços no trabalho são reconhecidos e valorizados.',
  'I can rely on my manager for support when needed.': 'Posso contar com o apoio do meu gestor quando preciso.',
  'I have a say in how I carry out my work.': 'Tenho voz sobre como realizo meu trabalho.',
  'I am clear about what is expected of me.': 'Tenho clareza sobre o que se espera de mim.',
  'There is friction or conflict within my team.': 'Há atritos ou conflitos no meu time.',
  'Over the last month I have felt stressed by work.': 'No último mês, me senti estressado pelo trabalho.',
  'Over the last month I have felt anxious or on edge.': 'No último mês, me senti ansioso ou tenso.',
  'Over the last month I have felt emotionally drained by work.': 'No último mês, me senti emocionalmente esgotado pelo trabalho.',

  /* ---- session runner ---- */
  'How are you right now?': 'Como você está agora?',

  /* ---- onboarding dev bar ---- */
  'full · 6 min': 'completa · 6 min',
  'demo · 1 min': 'demo · 1 min',
  'skip →': 'pular →',

  /* ---- session composer ---- */
  'Compose a session': 'Compor uma sessão',
  'For {name}': 'Para {name}',
  'Pick a few presets — no timeline needed.': 'Escolha alguns presets — sem precisar de timeline.',
  'Fine-tune in the Studio if you want.': 'Refine no Studio se quiser.',
  'Length': 'Duração',
  'Quick': 'Breve',
  'Standard': 'Padrão',
  /* Feminine: it qualifies «sessão», and it is how the POs write it
     (wizard v12). Italian already reads «Profonda» on these screens. */
  'Deep': 'Profunda',
  'Soundscape': 'Paisagem sonora',
  'Lake': 'Lago',
  'Air': 'Ar',
  'Brainwave': 'Onda cerebral',
  'deep rest / sleep': 'descanso profundo / sono',
  'calm / letting go': 'calma / soltar',
  'relaxed focus': 'foco relaxado',
  'steady & resilient': 'estável e resiliente',
  'Guiding voice': 'Voz-guia',
  'Toggle voice': 'Ativar/desativar voz',
  'Preview uses a placeholder voice — synthesize the real spoken voice in the Studio.': 'A prévia usa uma voz provisória — sintetize a voz falada real no Studio.',
  'Intensity': 'Intensidade',
  'Building…': 'Gerando…',
  'Generate preview': 'Gerar prévia',
  'Preview': 'Prévia',
  'Export WAV': 'Exportar WAV',
  'Open in Studio': 'Abrir no Studio',
  'Use for this session': 'Usar nesta sessão',
  'Start this session': 'Iniciar esta sessão',
  'Anxiety': 'Ansiedade',
  'Depression': 'Depressão',
  'Burnout': 'Burnout',
  'Stress': 'Estresse',
  'Resilience': 'Resiliência',
  /* Famílias autoguiadas (ver types/domain.ts). Calm / Focus / Energy e
     Growth já existem acima — mesma palavra, uma entrada só. */
  'Vitality': 'Vitalidade',
  'First steps': 'Primeiros passos',

  /* ---- demo hub ---- */
  'All apps': 'Todos os apps',
  'One platform, four surfaces': 'Uma plataforma, quatro superfícies',
  'Pick a surface to test. Each one has its own login.': 'Escolha uma superfície para testar. Cada uma tem seu próprio login.',
  'Employee app': 'App do colaborador',
  'Guided sound sessions, progress, quarterly check-in. Create your own account with any email and password.': 'Sessões sonoras guiadas, progresso, check-in trimestral. Crie sua conta com qualquer email e senha.',
  'Therapist app': 'App do terapeuta',
  'Patient roster, live sessions, clinical reports. Sign up with name and CRP — new clinicians start as pending until approved in the admin console.': 'Lista de pacientes, sessões ao vivo, relatórios clínicos. Cadastre-se com nome e CRP — novos clínicos começam como "pendentes" até serem aprovados no console admin.',
  'Employer dashboard': 'Painel da empresa',
  'Admin console': 'Console admin',
  'Protocol catalog, companies, users, therapist credential approvals.': 'Catálogo de protocolos, empresas, usuários, aprovação de credenciais de terapeutas.',
  'Sound Studio': 'Sound Studio',
  'Internal audio-authoring tool (in English).': 'Ferramenta interna de produção de áudio (em inglês).',
  'Sign in as': 'Entre como',
  'Open': 'Abrir',
  'Continue': 'Continuar',
  'Signed in': 'Conectado',

  /* ---- signup provisioning + therapist request ---- */
  'Company code (from HR, optional)': 'Código da empresa (do RH, opcional)',
  'Unknown company code — ask HR for the right one.': 'Código de empresa desconhecido — pergunte ao RH o código correto.',
  'We could not finish creating your account just now. Try again in a moment.': 'Não conseguimos terminar de criar a sua conta agora. Tente de novo em um instante.',
  'We could not finish creating your account just now. Check the details and try again.': 'Não conseguimos terminar de criar a sua conta agora. Confira os dados e tente de novo.',
  'We could not finish creating your clinician record just now. Try again in a moment.': 'Não conseguimos terminar o seu cadastro profissional agora. Tente de novo em um instante.',
  'Release this address so I can register again': 'Liberar este endereço para eu poder me cadastrar de novo',
  'Releasing…': 'Liberando…',
  'We could not release this address. The goodloop team can finish it.': 'Não conseguimos liberar este endereço. A equipe goodloop pode concluir isso.',
  'This deletes the unfinished account so the address is free again. Continue?': 'Isto apaga a conta incompleta e libera o endereço. Continuar?',
  'Talk to a therapist': 'Fale com um terapeuta',
  'Request a session — a clinician will pick it up.': 'Solicite uma sessão — um clínico vai atender.',
  'Request sent — waiting for a therapist': 'Solicitação enviada — aguardando um terapeuta',
  "You'll be contacted to schedule.": 'Você será contatado para agendar.',
  'A therapist accepted your request': 'Um terapeuta aceitou sua solicitação',
  'They will schedule the session with you.': 'Ele vai agendar a sessão com você.',
  'Request sent': 'Solicitação enviada',

  /* ---- B2C session wizard ---- */
  'How do you feel right now?': 'Como você se sente agora?',
  'Choose the item that best describes your situation.': 'Escolha a opção que melhor descreve sua situação.',
  'Anxious, worried, agitated, nervous, in panic, shortness of breath, heart racing': 'Ansioso, preocupado, agitado, nervoso, em pânico, falta de ar, coração acelerado',
  'Tense, under pressure, overloaded, overwhelmed, stuck, too many things': 'Tenso, sob pressão, sobrecarregado, atropelado, travado, coisas demais',
  'Sad, down, empty, hopeless, lonely, unmotivated, worthless': 'Triste, pra baixo, vazio, sem esperança, sozinho, sem motivação, sem valor',
  'Exhausted, burned out, drained, batteries empty, can’t cope with work or caregiving': 'Exausto, esgotado, drenado, baterias vazias, não dou conta do trabalho ou de cuidar dos outros',
  'Resistant to change, going through a hard time, unsure of my abilities, want to grow': 'Resistente a mudanças, passando por um momento difícil, inseguro das minhas capacidades, quero crescer',
  'I’m tired': 'Estou cansado',
  'Calm, at peace, doing well, want to maintain my wellbeing': 'Calmo, em paz, indo bem, quero manter meu bem-estar',
  'Is your tiredness from too much work or caregiving, a general drop in vitality, or pressure you keep pushing through?': 'Seu cansaço vem de trabalho demais ou de cuidar dos outros, de uma queda geral de vitalidade, ou de uma pressão que você segue aguentando?',
  'From too much work or caregiving for others': 'De trabalho demais ou de cuidar dos outros',
  'A general drop in vitality and motivation': 'Uma queda geral de vitalidade e motivação',
  'I feel under pressure and drained but still pushing through': 'Me sinto sob pressão e drenado, mas sigo em frente',
  'On a scale from 1 to 10, how strong is the feeling right now?': 'Numa escala de 1 a 10, quão forte está a sensação agora?',
  'mild': 'leve',
  'very strong': 'muito forte',
  'What best describes how you feel right now?': 'O que melhor descreve como você se sente agora?',
  'I feel my body activated: short breath, racing heart, physical tension': 'Sinto o corpo ativado: respiração curta, coração acelerado, tensão física',
  'A diffuse agitation, constant alarm, I cannot calm down': 'Uma agitação difusa, alarme constante, não consigo me acalmar',
  'I am overwhelmed by emotions, I cannot manage the emotional wave': 'Estou tomado pelas emoções, não consigo lidar com a onda emocional',
  'I am worried about the future, unsure about what will happen': 'Estou preocupado com o futuro, inseguro sobre o que vai acontecer',
  'I carry a burden, I want to let something go': 'Carrego um peso, quero soltar alguma coisa',
  'What is the main source of your stress right now?': 'Qual é a principal fonte do seu estresse agora?',
  'Mental tension, I cannot focus, my mind is crowded': 'Tensão mental, não consigo focar, a mente está lotada',
  'Too many things to do, I feel overloaded and overwhelmed': 'Coisas demais para fazer, me sinto sobrecarregado e atropelado',
  'Work invades everything, I cannot switch off': 'O trabalho invade tudo, não consigo desligar',
  'I am drained by stress but I must keep going': 'Estou drenado pelo estresse mas preciso continuar',
  'I know what I need to do but I am stuck, I procrastinate': 'Sei o que preciso fazer mas estou travado, procrastino',
  'What do you feel most strongly during this period?': 'O que você sente mais forte neste período?',
  'Sadness, low mood, everything grey, little hope': 'Tristeza, humor baixo, tudo cinza, pouca esperança',
  'I feel inadequate, worthless, I criticize myself constantly': 'Me sinto inadequado, sem valor, me critico o tempo todo',
  'I feel alone, isolated, disconnected from others': 'Me sinto sozinho, isolado, desconectado dos outros',
  'Nothing interests me, I lack energy and motivation to do anything': 'Nada me interessa, falta energia e motivação para qualquer coisa',
  'I am wounded, I want to close a chapter and start again': 'Estou ferido, quero fechar um capítulo e recomeçar',
  'Which of the following best reflects your situation?': 'Qual das opções abaixo reflete melhor sua situação?',
  'I am exhausted, I have nothing left to give, I need to stop': 'Estou exausto, não tenho mais nada para dar, preciso parar',
  'I cannot say no, I take everything on myself, I am invaded by others': 'Não consigo dizer não, assumo tudo, os outros me invadem',
  'Batteries empty, I need to recharge and recover energy': 'Baterias vazias, preciso recarregar e recuperar energia',
  'I am running senselessly, I have lost sight of what really matters': 'Estou correndo sem sentido, perdi de vista o que realmente importa',
  'I no longer recognize myself, I live on autopilot, I have lost myself': 'Não me reconheço mais, vivo no piloto automático, me perdi',
  'What are you trying to develop?': 'O que você está tentando desenvolver?',
  'I struggle with changes, I get destabilized easily': 'Tenho dificuldade com mudanças, me desestabilizo fácil',
  'I am going through a hard blow, a very difficult period': 'Estou passando por um golpe duro, um período muito difícil',
  'I doubt my abilities, I do not feel up to it': 'Duvido das minhas capacidades, não me sinto à altura',
  'I feel without a safety net, I need support and connections': 'Me sinto sem rede de apoio, preciso de suporte e conexões',
  'I want to grow, give a direction and a purpose to my life': 'Quero crescer, dar uma direção e um propósito à minha vida',
  'How much time do you have right now?': 'Quanto tempo você tem agora?',
  'Quick session': 'Sessão rápida',
  'Standard session': 'Sessão padrão',
  'Deep session': 'Sessão profunda',
  'recommended': 'recomendada',
  'A few quick questions find the right session for now': 'Algumas perguntas rápidas encontram a sessão certa para agora',
  'Repeat': 'Repetir',
  'Same as last time': 'Igual à última vez',
  'Didn’t resonate?': 'Não ressoou?',
  'The alternative to your last choice': 'A alternativa à sua última escolha',
  'Cancel': 'Cancelar',
  'Before we start': 'Antes de começar',
  'full session': 'sessão inteira',
  'Continue your path': 'Continue seu caminho',
  'session {n} of {total}': 'sessão {n} de {total}',
  'Path complete — check in to begin the next one': 'Caminho completo — faça um novo check-in para começar o próximo',
  'Feeling different?': 'Se sentindo diferente?',
  'Check in again': 'Faça o check-in de novo',
  'A new check-in restarts your path from today’s answers': 'Um novo check-in reinicia seu caminho a partir das respostas de hoje',
  'Choose a therapist': 'Escolha um terapeuta',
  'Session booked': 'Sessão agendada',
  'No therapists are available yet — try again soon.': 'Nenhum terapeuta disponível ainda — tente de novo em breve.',
  'This therapist has no open times in the next two weeks.': 'Este terapeuta não tem horários livres nas próximas duas semanas.',
  'Your session with {name} is confirmed.': 'Sua sessão com {name} está confirmada.',
  'When the time comes, an "Enter session" button appears on your home screen.': 'Na hora da sessão, o botão “Entrar na sessão” aparece na sua tela inicial.',
  'Enter session': 'Entrar na sessão',
  'Your therapist is waiting — {name}': 'Seu terapeuta está esperando — {name}',
  'Session with {name}': 'Sessão com {name}',
  'the button to enter appears here at the time': 'o botão para entrar aparece aqui no horário',
  'Cancel booking': 'Cancelar agendamento',
  'Schedule a session': 'Agendar uma sessão',
  'Pick a therapist and a time that works for you.': 'Escolha um terapeuta e um horário que funcione para você.',

  /* ---- home: next session + repeat ---- */
  'Next session': 'Próxima sessão',
  'The session you did last time': 'A sessão que você fez da última vez',

  /* ---- numeric check-in (0–10) ---- */
  'How are you feeling, from 0 to 10?': 'Como você se sente, de 0 a 10?',
  '{v} of 10': '{v} de 10',
  'Not well at all': 'Nada bem',
  'Very well': 'Muito bem',
  'before': 'antes',
  '0 = not well at all · 10 = very well': '0 = nada bem · 10 = muito bem',
  'How do you feel now, compared to before?': 'Como você se sente agora, comparado a antes?',
  'Your answer before the session was {v}.': 'Antes da sessão você respondeu {v}.',
  'better than before': 'melhor do que antes',

  /* ---- patient side of a monitored session ---- */
  'Your therapist': 'Seu terapeuta',
  'your therapist is speaking': 'seu terapeuta está falando',
  'Close your eyes and follow the sound.': 'Feche os olhos e siga o som.',
  'Paused by your therapist': 'Pausado pelo seu terapeuta',
  'Leave the session': 'Sair da sessão',

  /* ---- the library's own words ------------------------------------------

     The 19 editorial sessions, the five pathways and the labels that group
     them. Their English source lives in `src/data/selfuse.ts`, and every
     screen already printed them through `t()` — the dictionary simply had
     nothing to answer with, so an app switched to Portuguese kept an English
     library inside it.

     A PO who publishes a protocol with a translated name overrides these:
     see `i18n` on the catalog entry (src/types/domain.ts). This is what a
     person reads until then. */
  'Focus & Clarity': 'Foco e clareza',
  'Sharpen attention and think clearly under pressure.':
    'Afine a atenção e pense com clareza mesmo sob pressão.',
  'A short reset for a scattered mind. It settles the body first, then narrows attention to one thing at a time, so you can go back to what you were doing without the noise.':
    'Um reset curto para a mente dispersa. Primeiro acalma o corpo, depois estreita a atenção a uma coisa de cada vez, para você voltar ao que estava fazendo sem o ruído.',
  'A few slow breaths to settle': 'Algumas respirações lentas para assentar',
  'Guided attention, one thing at a time': 'Atenção guiada, uma coisa de cada vez',
  'A clear, unhurried close': 'Um fecho claro, sem pressa',
  'Demand Management': 'Gestão das demandas',
  'Reorganize competing tasks without feeling swamped.':
    'Reorganize tarefas que competem entre si sem se sentir soterrado.',
  'For the days when everything is urgent. It separates what is actually yours to carry from what only feels that way, and gives the pile an order you can work with.':
    'Para os dias em que tudo é urgente. Separa o que é de fato seu carregar do que só parece ser, e dá à pilha uma ordem com que dá para trabalhar.',
  'Naming what is on your plate': 'Dar nome ao que está no seu prato',
  'Letting the pile settle into an order': 'Deixar a pilha encontrar uma ordem',
  'One next step, not ten': 'Um próximo passo, não dez',
  'Personal Balance': 'Equilíbrio pessoal',
  'Find the line between what you give and what you keep.':
    'Encontre a linha entre o que você dá e o que guarda para si.',
  'A session about proportion. It looks at where your time and energy actually go, and gently returns some of it to you.':
    'Uma sessão sobre proporção. Olha para onde seu tempo e sua energia realmente vão, e devolve um pouco deles a você, sem pressa.',
  'A slow body scan': 'Uma varredura lenta do corpo',
  'Noticing where your energy goes': 'Perceber para onde vai a sua energia',
  'Reclaiming a little of it': 'Retomar um pouco dela',
  'Inner Strength': 'Força interior',
  'Steady yourself when the demands keep coming.': 'Mantenha-se firme quando as demandas não param.',
  'Built for stretches that do not let up. It works with steadiness rather than push — the kind of strength that lasts a whole week, not one afternoon.':
    'Feita para períodos que não dão trégua. Trabalha com firmeza em vez de impulso — o tipo de força que dura uma semana inteira, não uma tarde.',
  'Grounding through the body': 'Enraizar-se pelo corpo',
  'Working with steadiness, not push': 'Trabalhar com firmeza, não com impulso',
  'A settled, durable close': 'Um fecho assentado e duradouro',
  'Action & Decision': 'Ação e decisão',
  'Move from turning it over to actually choosing.': 'Saia de ficar remoendo e escolha de verdade.',
  'For when a decision has been going round for too long. It quiets the loop and makes room for a choice you can stand behind.':
    'Para quando uma decisão está girando há tempo demais. Silencia o circuito e abre espaço para uma escolha que você sustenta.',
  'Quieting the loop': 'Silenciar o circuito',
  'Making room for one choice': 'Abrir espaço para uma escolha',
  'Leaving with a first step': 'Sair com um primeiro passo',
  'Calm & Safety': 'Calma e segurança',
  'Find calm before high-pressure situations.': 'Encontre calma antes de situações de muita pressão.',
  'The one to reach for when the pressure is already here. It brings an activated body down to a slower, safer baseline.':
    'Aquela para buscar quando a pressão já chegou. Traz um corpo ativado de volta a um ritmo mais lento e mais seguro.',
  'Slowing the breath': 'Desacelerar a respiração',
  'Settling an activated body': 'Assentar um corpo ativado',
  'A steady, safe close': 'Um fecho estável e seguro',
  'Breathing & Presence': 'Respiração e presença',
  'Come back to the room and to your own breath.': 'Volte para a sala e para a sua respiração.',
  'The simplest session in the library. Breath, body, room — nothing else asked of you.':
    'A sessão mais simples da biblioteca. Respiração, corpo, sala — nada mais é pedido de você.',
  'A guided breath pattern': 'Um padrão de respiração guiado',
  'Contact with the room around you': 'Contato com a sala ao seu redor',
  'Nothing else asked of you': 'Nada mais é pedido de você',
  'Confidence in the Moment': 'Confiança no momento',
  'Walk into the next ten minutes as yourself.': 'Entre nos próximos dez minutos sendo você mesmo.',
  'For just before something that matters. It puts the future back at a workable distance so you can be present for what is actually happening.':
    'Para o instante antes de algo que importa. Recoloca o futuro a uma distância administrável, para você estar presente no que está de fato acontecendo.',
  'Settling the anticipation': 'Assentar a espera',
  'Returning to the present': 'Voltar ao presente',
  'Walking in as yourself': 'Entrar sendo você mesmo',
  'Permission to Pause': 'Permissão para parar',
  'Stop, without having to earn it first.': 'Parar sem ter de merecer antes.',
  'The first session of recovery. It does not ask you to do anything — its whole job is to let you stop.':
    'A primeira sessão da recuperação. Não pede nada de você — seu único trabalho é deixar você parar.',
  'Permission to put it down': 'Permissão para pousar tudo',
  'A long, unhurried settle': 'Um assentar longo, sem pressa',
  'No task at the end': 'Nenhuma tarefa no final',
  'Healthy Boundaries': 'Limites saudáveis',
  'Protect the time and energy that are yours.': 'Proteja o tempo e a energia que são seus.',
  'About the edges of your day. It rehearses the small, ordinary act of keeping something for yourself.':
    'Sobre as bordas do seu dia. Ensaia o gesto pequeno e comum de guardar algo para si.',
  'Finding the edges of your day': 'Encontrar as bordas do seu dia',
  'Rehearsing keeping something back': 'Ensaiar guardar algo para si',
  'A firmer, kinder close': 'Um fecho mais firme e mais gentil',
  'Energy Renewal': 'Renovação de energia',
  'Rebuild after a long stretch of giving.': 'Reconstrua depois de um longo período se doando.',
  'For the part of recovery that comes after stopping. Quiet, restorative, and deliberately slow.':
    'Para a parte da recuperação que vem depois de parar. Silenciosa, restauradora e lenta de propósito.',
  'A deeply slow pace': 'Um ritmo profundamente lento',
  'Restoration rather than effort': 'Restauração, não esforço',
  'Warmth at the close': 'Calor no fecho',
  'Conscious Priorities': 'Prioridades conscientes',
  'Decide what deserves you, and what does not.': 'Decida o que merece você e o que não merece.',
  'A session about choosing. It sorts what actually matters from what is only loud.':
    'Uma sessão sobre escolher. Separa o que de fato importa do que só faz barulho.',
  'Sorting loud from important': 'Separar o barulhento do importante',
  'Choosing on purpose': 'Escolher de propósito',
  'Leaving lighter': 'Sair mais leve',
  'Professional Authenticity': 'Autenticidade profissional',
  'Work in a way that still sounds like you.': 'Trabalhar de um jeito que ainda soe como você.',
  'For when the role has drifted away from the person. It reconnects what you do with who you are.':
    'Para quando o papel se afastou da pessoa. Reconecta o que você faz com quem você é.',
  'Reconnecting role and person': 'Reconectar papel e pessoa',
  'Naming what you want to keep': 'Dar nome ao que você quer manter',
  'A grounded, honest close': 'Um fecho enraizado e honesto',
  'Flexibility & Adaptation': 'Flexibilidade e adaptação',
  'Bend with what changes instead of bracing against it.':
    'Curve-se com o que muda em vez de enrijecer contra.',
  'For periods where the ground keeps moving. It practises adapting without losing your footing.':
    'Para períodos em que o chão não para de se mover. Treina adaptar-se sem perder o apoio.',
  'Grounding first': 'Primeiro enraizar',
  'Practising give rather than brace': 'Treinar ceder em vez de enrijecer',
  'A steady, mobile close': 'Um fecho estável e móvel',
  'Overcoming Challenges': 'Superar desafios',
  'Meet a hard thing with more than dread.': 'Encare algo difícil com mais do que receio.',
  'It takes something difficult that is coming and rehearses meeting it — not avoiding it, and not pretending it is small.':
    'Pega algo difícil que está por vir e ensaia o encontro — sem evitar e sem fingir que é pequeno.',
  'Settling before the hard thing': 'Assentar antes do que é difícil',
  'Rehearsing meeting it': 'Ensaiar o encontro',
  'Leaving with your footing': 'Sair com o seu apoio',
  'Self-Confidence & Efficacy': 'Autoconfiança e eficácia',
  'Remember what you are actually able to do.': 'Lembre do que você é de fato capaz de fazer.',
  'A session that works with evidence rather than encouragement — the things you have already handled.':
    'Uma sessão que trabalha com evidências em vez de incentivo — as coisas que você já deu conta.',
  'Recalling what you have handled': 'Lembrar do que você já deu conta',
  'Letting it register in the body': 'Deixar que o corpo registre',
  'A quietly confident close': 'Um fecho confiante e silencioso',
  'Supportive Connections': 'Vínculos que sustentam',
  'Feel the people who are on your side.': 'Sinta as pessoas que estão do seu lado.',
  'About not doing it alone. It brings the people who steady you back into the room.':
    'Sobre não fazer isso sozinho. Traz de volta para a sala as pessoas que te sustentam.',
  'Bringing support to mind': 'Trazer à mente quem te apoia',
  'Letting it be felt, not just thought': 'Deixar sentir, não só pensar',
  'A warmer close': 'Um fecho mais caloroso',
  'Vision & Growth': 'Visão e crescimento',
  'Look further out than this week.': 'Olhe mais longe do que esta semana.',
  'The longest view in the library. It lifts your attention past the immediate and asks where you are actually going.':
    'O olhar mais longo da biblioteca. Levanta sua atenção para além do imediato e pergunta para onde você está indo de verdade.',
  'Widening the view': 'Ampliar o olhar',
  'Naming a direction': 'Dar nome a uma direção',
  'A clear, open close': 'Um fecho claro e aberto',
  'Vitality & Motivation': 'Vitalidade e motivação',
  'A gentle way back into movement.': 'Um jeito gentil de voltar ao movimento.',
  'For the flat days. It does not push — it makes a small amount of momentum available again.':
    'Para os dias sem brilho. Não empurra — devolve um pouco de impulso.',
  'A soft, low-demand start': 'Um começo suave, que pede pouco',
  'A little momentum, gently': 'Um pouco de impulso, com delicadeza',
  'No pressure at the end': 'Nenhuma pressão no final',
  'Focus & Performance': 'Foco e desempenho',
  'For anyone who has to perform under pressure: a crowded mind, trouble concentrating, performance anxiety, putting things off as a deadline closes in.':
    'Para quem precisa render sob pressão: mente cheia, dificuldade de concentração, ansiedade de desempenho, adiar enquanto o prazo se aproxima.',
  'The Working Day': 'Dia de trabalho',
  'A progressive journey for the structured management of everyday working stress: first calm is recovered, then demands are reorganised, then boundaries are protected, and finally confidence is consolidated.':
    'Um percurso progressivo para a gestão estruturada do estresse do trabalho no dia a dia: primeiro se recupera a calma, depois se reorganizam as demandas, depois se protegem os limites e, por fim, se consolida a confiança.',
  'Energy & Rest': 'Energia e descanso',
  'For anyone who feels emptied out, exhausted, chronically in energy debt. Progressive regeneration: from allowing yourself to stop, through to a deeper recharge.':
    'Para quem se sente esvaziado, exausto, cronicamente em dívida de energia. Regeneração progressiva: de se permitir parar até uma recarga mais profunda.',
  'Balance & Boundaries': 'Equilíbrio e limites',
  'For anyone who struggles to switch off from work, whose line between professional and personal life has blurred, who is over-connected and relationally overloaded.':
    'Para quem tem dificuldade de desligar do trabalho, para quem viu a linha entre vida profissional e pessoal se apagar, para quem está hiperconectado e sobrecarregado nas relações.',
  'Growth & Resilience': 'Crescimento e resiliência',
  'The longest and deepest journey, oriented towards personal and professional development. For anyone looking for growth, flexibility and a longer view.':
    'O percurso mais longo e mais profundo, voltado ao desenvolvimento pessoal e profissional. Para quem busca crescimento, flexibilidade e um olhar mais longo.',
  'Balance': 'Equilíbrio',
  'Growth': 'Crescimento',
  'Focus & Management': 'Foco e gestão',
  'Calm & Presence': 'Calma e presença',
  'Standalone': 'Avulsas',

  /* ---- the library's own words ------------------------------------------

     The 19 editorial sessions, the five pathways and the labels that group
     them. Their English source lives in `src/data/selfuse.ts`, and every
     screen already printed them through `t()` — the dictionary simply had
     nothing to answer with, so an app switched to Portuguese kept an English
     library inside it.

     A PO who publishes a protocol with a translated name overrides these:
     see `i18n` on the catalog entry (src/types/domain.ts). This is what a
     person reads until then. */
  'For when your mind is scattered and you need clarity under pressure.':
    'Para quando a mente está dispersa e você precisa de clareza sob pressão.',
  'Regain calm, reorganize demands, and build healthy boundaries.':
    'Recuperar a calma, reorganizar as demandas e construir limites saudáveis.',
  'From exhaustion to renewed vitality. Permission to pause, then rebuild.':
    'Da exaustão a uma vitalidade nova. Primeiro a permissão de parar, depois a reconstrução.',
  'Protect your time, set limits, reconnect with what matters.':
    'Proteger seu tempo, colocar limites, reconectar com o que importa.',
  'Long-term development: flexibility, strength, vision.':
    'Desenvolvimento de longo prazo: flexibilidade, força, visão.',

  /* ---- noite ou dia ---- */
  'Appearance': 'Aparência',
  'Background': 'Fundo',
  'Light': 'Claro',
  'Dark': 'Escuro',
  'Stays on this device. It is not saved to your account.': 'Fica neste aparelho. Não é salvo na sua conta.',
  'Night': 'Noite',
  'Day': 'Dia',
  'Automatic': 'Automático',
  'A session always plays on a dark screen, whichever you pick.':
    'A sessão sempre toca com a tela escura, qualquer que seja a sua escolha.',

  /* ---- the rails the library groups itself into ---- */
  'Six minutes': 'Seis minutos',
  'When that is all you have': 'Quando é todo o tempo que você tem',
  'Longer sessions': 'Sessões mais longas',
  'For when you will not be interrupted': 'Para quando ninguém vai te interromper',
  'New in the library': 'Novo na biblioteca',
  'Categories': 'Categorias',

  /* ---- the rest of the surface, swept ------------------------------------

     Every `t()` key in src/selfuse, src/auth and the live catalog, checked
     against this file: 299 of the 354 had no answer here and fell back to the
     English source, which is what a Portuguese demo would have been reading.
     The mode used to be called "Self Use" on screen. It is the Biblioteca
     now: a person opening the app is looking at a library of sessions, and
     an English product term told them nothing about that. */
  'Close': 'Fechar',
  'This measure is recorded by your therapist during your session.':
    'Esta medida é registrada pelo seu terapeuta durante a sessão.',
  'Your answers have been sent to {name}.': 'Suas respostas foram enviadas para {name}.',
  'Your answers have been sent to your therapist.': 'Suas respostas foram enviadas para o seu terapeuta.',
  'Questionnaires like this one are read alongside everything else your therapist knows about you. You will go through the results together.':
    'Questionários como este são lidos junto com tudo o mais que seu terapeuta sabe sobre você. Vocês vão ver os resultados juntos.',
  '{n} of {total}': '{n} de {total}',
  '{n} min': '{n} min',
  'Send': 'Enviar',
  'Next': 'Avançar',
  '{n} questions still to answer.': 'Ainda faltam {n} perguntas.',
  'The library is being prepared.': 'A biblioteca está sendo preparada.',
  'Sessions appear here as soon as they are published.': 'As sessões aparecem aqui assim que forem publicadas.',
  'All themes': 'Todos os temas',
  'Journeys': 'Jornadas',
  'Duration': 'Duração',
  'Any length': 'Qualquer duração',
  'Theme': 'Tema',
  '{n} sessions': '{n} sessões',
  'Clear filters': 'Limpar filtros',
  'Nothing matches "{q}".': 'Nada corresponde a "{q}".',
  'No sessions match.': 'Nenhuma sessão corresponde.',
  'Today in your pathway': 'Hoje no seu percurso',
  'A good place to start': 'Um bom lugar para começar',
  '{done} of {total} this week': '{done} de {total} esta semana',
  'Play': 'Ouvir',
  'See pathway': 'Ver o percurso',
  'More': 'Detalhes',
  'Scroll left': 'Rolar para a esquerda',
  'Scroll right': 'Rolar para a direita',
  'Ambient bed': 'Tapete sonoro',
  'Help me choose': 'Me ajude a escolher',
  '{n} weeks': '{n} semanas',
  'In progress': 'Em andamento',
  'Completed': 'Concluído',
  '{per} sessions/wk': '{per} sessões/sem',
  '{n} week(s) of this pathway are not available right now, so it is shorter than usual.':
    '{n} semanas deste percurso não estão disponíveis agora, então ele está mais curto que o normal.',
  'Start Pathway': 'Começar o percurso',
  'Week {n}': 'Semana {n}',
  'Your own mix': 'A sua escolha',
  'A consolidation week — repeat whichever of these worked best for you.':
    'Uma semana de consolidação: repita a que fez mais bem a você.',
  'This week': 'Esta semana',
  'TODAY': 'HOJE',
  'Rest': 'Descanso',
  'Start {day} session': 'Começar a sessão de {day}',
  'No recorded voice is published for this session yet — it plays an ambient bed.':
    'Ainda não há voz gravada publicada para esta sessão: ela toca um tapete sonoro.',
  'Choose a length to begin': 'Escolha uma duração para começar',
  'Part of pathway:': 'Faz parte do percurso:',
  'What to expect': 'O que esperar',
  'Skip': 'Pular',
  'Step {n} of {total}': 'Passo {n} de {total}',
  'Start listening': 'Começar a ouvir',
  'Thanks! Saved.': 'Pronto, salvo.',
  'Average {n} · {label}': 'Média {n} · {label}',
  'Weekly check-in': 'Check-in semanal',
  'From 1 to 5. The line is last week.': 'De 1 a 5. A linha é a semana passada.',
  'From 1 to 5. Next week you will see the change.': 'De 1 a 5. Na próxima semana você verá a mudança.',
  'Finish': 'Concluir',
  'Wellbeing snapshot saved.': 'Retrato do bem-estar salvo.',
  'Scale 0–100': 'Escala 0–100',
  'Monthly wellbeing': 'Bem-estar mensal',
  'Add a note (optional)': 'Escreva uma nota (opcional)',
  'Mood calendar': 'Calendário do humor',
  'How was your day?': 'Como foi o seu dia?',
  'Save': 'Salvar',
  'Matches what you chose': 'De acordo com o que você escolheu',
  '{len}, {per} sessions per week.': '{len}, {per} sessões por semana.',
  '~{n} min per session': '~{n} min por sessão',
  'See this pathway': 'Ver este percurso',
  'Change my answers': 'Mudar minhas respostas',
  'See all pathways': 'Ver todos os percursos',
  '{n} of 4': '{n} de 4',
  'Four questions, and we will point you at a pathway. Skip any of them.':
    'Quatro perguntas e indicamos um percurso. Pode pular qualquer uma.',
  'How much time can you dedicate to yourself?': 'Quanto tempo você consegue dedicar a si mesmo?',
  '{n} minutes': '{n} minutos',
  'When would you prefer your session?': 'Quando você prefere fazer a sessão?',
  'What matters most to you right now?': 'O que mais importa para você agora?',
  'Show me a pathway': 'Me mostre um percurso',
  'Just suggest something': 'Só sugira alguma coisa',
  'Log Out': 'Sair',
  'Account Settings': 'Configurações da conta',
  'Name': 'Nome',
  'Linked company': 'Empresa vinculada',
  'Not linked': 'Nenhuma empresa',
  'Notifications': 'Notificações',
  'Self Use reminders': 'Lembretes das sessões',
  'Reminder time': 'Horário do lembrete',
  'Weekly check-in reminder': 'Lembrete do check-in semanal',
  'Monthly wellbeing reminder': 'Lembrete do bem-estar mensal',
  'Motivational nudges': 'Pequenos incentivos',
  'Therapist session reminders': 'Lembretes das sessões com o terapeuta',
  'Prescription reminders': 'Lembretes das sessões indicadas',
  'Each setting is independent. Reminders never contain health information.':
    'Cada opção é independente. Os lembretes nunca contêm informações de saúde.',
  'Session Preferences': 'Preferências das sessões',
  'Default duration': 'Duração padrão',
  'Preferred time': 'Horário preferido',
  'Audio quality': 'Qualidade do áudio',
  'Updated {date}': 'Atualizado em {date}',
  'Not set': 'Não definido',
  'Privacy & Data': 'Privacidade e dados',
  'Consents': 'Consentimentos',
  'App usage & session data': 'Uso do app e dados das sessões',
  'REQUIRED': 'OBRIGATÓRIO',
  'Aggregate company reports': 'Relatórios agregados para a empresa',
  'Off · never shared individually': 'Desligado · nunca compartilhado individualmente',
  'Push notifications & reminders': 'Notificações e lembretes',
  'Share Self Use data with therapist': 'Compartilhar com o terapeuta os dados das suas sessões',
  'Revocable anytime': 'Revogável a qualquer momento',
  'Export my data': 'Exportar meus dados',
  'Delete my account': 'Excluir minha conta',
  'Delete your account?': 'Excluir sua conta?',
  'This permanently removes your account, sessions, and check-in history. This cannot be undone. Consider exporting your data first.':
    'Isso remove definitivamente sua conta, suas sessões e o histórico de check-ins. Não dá para desfazer. Considere exportar seus dados antes.',
  'Type DELETE to confirm': 'Digite DELETE para confirmar',
  'Delete account': 'Excluir a conta',
  'Help & Support': 'Ajuda e suporte',
  'Frequently asked questions': 'Perguntas frequentes',
  'Contact support': 'Falar com o suporte',
  'Report a problem': 'Relatar um problema',
  'About goodloop': 'Sobre a goodloop',
  'Version': 'Versão',
  'goodloop combines guided voice, stereo sound design and structured session phases into short audio practices you can fit into a working day.':
    'A goodloop reúne voz guiada, desenho sonoro em estéreo e fases estruturadas em práticas de áudio curtas, que cabem em um dia de trabalho.',
  'Nothing here yet.': 'Ainda nada por aqui.',
  'Your check-in and your mood calendar appear here once you start filling them in.':
    'Seu check-in e seu calendário do humor aparecem aqui assim que você começar a preenchê-los.',
  'Complete your weekly check-in': 'Faça o seu check-in semanal',
  'This week vs. last': 'Esta semana vs. a anterior',
  'Average': 'Média',
  'scale 1–5': 'escala 1–5',
  'No check-in yet.': 'Nenhum check-in ainda.',
  'Track your daily mood — it takes 1 second.': 'Registre seu humor do dia: leva 1 segundo.',
  'Take the monthly snapshot': 'Fazer o retrato mensal',
  'View your {month} report': 'Ver seu relatório de {month}',
  'Your company support (EAP)': 'O apoio da sua empresa (EAP)',
  'Crisis helpline': 'Linha de apoio em crise',
  'Back to Home': 'Voltar ao início',
  'Checking in — how are you doing?': 'Um instante — como você está?',
  'Not now': 'Agora não',
  'goodloop is a personal wellbeing and development program. It does not replace professional mental health support. If you need specialized assistance, talk to your doctor or your company’s support service.':
    'A goodloop é um programa pessoal de bem-estar e desenvolvimento. Ela não substitui o apoio profissional em saúde mental. Se você precisa de ajuda especializada, fale com seu médico ou com o serviço de apoio da sua empresa.',
  'This session is not available': 'Esta sessão não está disponível',
  'It is no longer in the catalog. If your therapist prescribed it, they can prescribe it again.':
    'Ela não está mais no catálogo. Se o seu terapeuta a indicou, ele pode indicá-la de novo.',
  'Go back': 'Voltar',
  '{done} of {total} this week.': '{done} de {total} esta semana.',
  'Search sessions': 'Buscar sessões',
  'demo {n}s': 'demo {n}s',
  'full length': 'duração completa',
  'Find a quiet place.': 'Procure um lugar tranquilo.',
  'Put on your headphones.': 'Coloque os fones de ouvido.',
  'Get comfortable.': 'Fique confortável.',
  /* o teste de fones não fica mais antes de cada sessão: este é o jeito
     de chamá-lo de volta depois de trocar de fones (lib/audioOutputs.ts) */
  'Check my headphones': 'Conferir meus fones',
  'Headphones recommended': 'Fones de ouvido recomendados',
  'Begin Session': 'Começar a sessão',
  'Put your headphones on. We will play a short tone in one ear.':
    'Coloque os fones. Vamos tocar um som curto em um dos ouvidos.',
  /* the headphone check: two buttons, one per ear */
  'Put your headphones on and tap each side. You should hear a tone in that ear.':
    'Coloque os fones e toque em cada lado. Você deve ouvir um som naquele ouvido.',
  'Check that both sides are plugged in and worn the right way round, then tap that side again.':
    'Veja se os dois lados estão conectados e no lado certo da cabeça, e toque naquele lado de novo.',
  'I heard nothing on this side':
    'Não ouvi nada deste lado',
  'Tap again to retry':
    'Toque de novo para tentar outra vez',
  /* the headphone check — two ears, random order, both required */
  'Check that both sides are plugged in and worn the right way round, then try again.':
    'Veja se os dois lados estão conectados e no lado certo da cabeça, e tente de novo.',
  'This device cannot play a sound right now, so the check cannot run.':
    'Este aparelho não consegue tocar um som agora, então a verificação não pode rodar.',
  'Left': 'Esquerdo',
  'Right': 'Direito',
  'This session is not available at the moment. Your therapist or the goodloop team can restore it.':
    'Esta sessão não está disponível no momento. Seu terapeuta ou a equipe goodloop podem restaurá-la.',
  'No recorded voice is published for this length yet — this plays an ambient bed.':
    'Para esta duração ainda não há voz gravada publicada: você ouve um tapete sonoro.',
  'Breathe in…': 'Inspire…',
  'The recorded audio could not be played, so this is the ambient bed.':
    'Não foi possível reproduzir o áudio gravado: você ouve o tapete sonoro.',
  'Phase {n}': 'Fase {n}',
  'Volume down': 'Diminuir o volume',
  'Volume': 'Volume',
  'Volume up': 'Aumentar o volume',
  'Position in the session': 'Ponto da sessão',
  'Keep listening': 'Continuar ouvindo',
  'Well done': 'Muito bem',
  'Take a moment before moving on.': 'Fique um momento aqui antes de seguir.',
  'I need support': 'Preciso de ajuda',
  'Therapist': 'Terapeuta',
  /* the preview bar an admin or a salesperson carries through the demo */
  'User': 'Usuário',
  'Company': 'Empresa',
  'Professional support': 'Apoio profissional',
  'In the meantime, your Self Use sessions are always here for you.':
    'Enquanto isso, suas sessões continuam aqui para você.',
  'Go to Self Use': 'Ir para a Biblioteca',
  'Questions? Contact your HR team or our support.':
    'Dúvidas? Fale com o RH da sua empresa ou com o nosso suporte.',
  'Request pending': 'Pedido em aberto',
  'Requested': 'Solicitado',
  'Waiting for confirmation': 'Aguardando confirmação',
  'Cancel request': 'Cancelar o pedido',
  'Professional support, when you need it': 'Apoio profissional, quando você precisar',
  'Connect with a licensed professional for guided sessions tailored to your needs.':
    'Conecte-se a um profissional habilitado para sessões guiadas conforme a sua necessidade.',
  'Find a therapist': 'Encontrar um terapeuta',
  'or': 'ou',
  'Have a connection code?': 'Tem um código de conexão?',
  'Enter code': 'Inserir o código',
  'Next session:': 'Próxima sessão:',
  'No session is scheduled yet.': 'Nenhuma sessão agendada ainda.',
  'Join Session': 'Entrar na sessão',
  'Change the time': 'Mudar o horário',
  'Book a session': 'Agendar uma sessão',
  'Opens 15 minutes before your session starts.': 'Abre 15 minutos antes do início da sessão.',
  'Your therapist will propose a time.': 'Seu terapeuta vai propor um horário.',
  'Questionnaires': 'Questionários',
  '{name} asked you to fill this in. Take it when you have a quiet few minutes.':
    '{name} pediu que você preenchesse isto. Faça quando tiver alguns minutos tranquilos.',
  'Start': 'Começar',
  'Sent': 'Enviado',
  'Prescriptions': 'Sessões indicadas',
  'No prescriptions yet.': 'Nenhuma sessão indicada ainda.',
  '{n}× {name} this week': '{n}× {name} esta semana',
  '{done} of {total} done': '{done} de {total} feitas',
  'Not available to play yet — your therapist has been told.':
    'Ainda não dá para reproduzir: seu terapeuta já foi avisado.',
  'Session history': 'Histórico de sessões',
  'Video session': 'Sessão por vídeo',
  'Notes shared': 'Notas compartilhadas',
  'Therapy goals': 'Objetivos da terapia',
  'Achieved': 'Alcançado',
  'Find a Therapist': 'Encontrar um terapeuta',
  'Professionals available through your company': 'Profissionais disponíveis pela sua empresa',
  'Could not load the list. Please try again.': 'Não foi possível carregar a lista. Tente de novo.',
  'No therapist is available through your company yet.': 'Ainda não há terapeuta disponível pela sua empresa.',
  'Your HR team can invite professionals to your convention.':
    'O RH da sua empresa pode convidar profissionais para o convênio.',
  'View Profile': 'Ver o perfil',
  'Could not load available times.': 'Não foi possível carregar os horários.',
  'That time was just taken. Please choose another.': 'Esse horário acabou de ser preenchido. Escolha outro.',
  /* Um terapeuta fica disponível para a empresa que o registrou e para
     mais nenhuma (titular, 02/12/2026 — supabase/49). */
  'This professional is no longer available through your company.':
    'Este profissional não está mais disponível pela sua empresa.',
  'This professional does not attend your company. Check the code, or ask your HR team.':
    'Este profissional não atende a sua empresa. Confira o código ou fale com o seu RH.',
  'Areas:': 'Áreas:',
  'Languages:': 'Idiomas:',
  'Available slots': 'Horários disponíveis',
  'No free times in the next three weeks. Try again later.':
    'Nenhum horário livre nas próximas três semanas. Tente mais tarde.',
  'Requesting…': 'Enviando…',
  'Request Session': 'Pedir uma sessão',
  'Booking shares only your name, the slot and your company. No health data is sent.':
    'O agendamento compartilha apenas seu nome, o horário e sua empresa. Nenhum dado de saúde é enviado.',
  'This code is not valid.': 'Este código não é válido.',
  'We could not connect you just now. Check your connection and try again.':
    'Não foi possível conectar agora. Verifique sua conexão e tente de novo.',
  'Enter your connection code': 'Digite seu código de conexão',
  'Your therapist will give you a unique code to connect your accounts.':
    'Seu terapeuta vai te dar um código único para conectar as contas.',
  'Connecting…': 'Conectando…',
  'Connect': 'Conectar',
  'Step 1 of 3': 'Passo 1 de 3',
  'About you': 'Sobre você',
  'Reason for consultation': 'Motivo da consulta',
  'Tell your therapist what brings you here…': 'Conte ao seu terapeuta o que traz você aqui…',
  'Active conditions': 'Condições em curso',
  'Optional': 'Opcional',
  'Current medications': 'Medicamentos em uso',
  'Step 2 of 3': 'Passo 2 de 3',
  'Consent': 'Consentimento',
  'Clinical data processing': 'Tratamento de dados clínicos',
  'Session notes': 'Notas da sessão',
  'Share Self Use history with therapist': 'Compartilhar com o terapeuta o histórico das suas sessões',
  'Share your Self Use history and check-ins. You can revoke this at any time.':
    'Compartilhe o histórico das suas sessões e seus check-ins. Você pode revogar quando quiser.',
  'OPTIONAL · DEFAULT OFF': 'OPCIONAL · DESLIGADO POR PADRÃO',
  'Step 3 of 3': 'Passo 3 de 3',
  'Connected with {name}.': 'Conectado com {name}.',
  'First session: To be scheduled': 'Primeira sessão: a agendar',
  'Your session with': 'Sua sessão com',
  'starts at {time}': 'começa às {time}',
  'Mic': 'Microfone',
  'ON': 'LIGADO',
  'OFF': 'DESLIGADO',
  'Camera': 'Câmera',
  'Mute': 'Desativar o microfone',
  'Unmute': 'Ativar o microfone',
  'Camera off': 'Desligar a câmera',
  'Camera on': 'Ligar a câmera',
  'Your camera is blocked. Allow it in your browser settings, then tap retry.':
    'Sua câmera está bloqueada. Autorize nas configurações do navegador e toque em Tentar de novo.',
  'Retry': 'Tentar de novo',
  'No camera available. A session needs a secure connection and a working camera.':
    'Nenhuma câmera disponível. Uma sessão precisa de conexão segura e de uma câmera funcionando.',
  'Stereo headphones are required for this session': 'Esta sessão exige fones de ouvido estéreo',
  'Your therapist is here. The session will open by itself.': 'Seu terapeuta chegou. A sessão abre sozinha.',
  'Waiting for your therapist to open the room…': 'Aguardando seu terapeuta abrir a sala…',
  'Stay on this screen — the call opens on its own.': 'Fique nesta tela: a chamada abre sozinha.',
  'Leave': 'Sair',
  'Session ended': 'Sessão encerrada',
  'End': 'Encerrar',
  'Debrief with your therapist': 'Conversa final com seu terapeuta',
  'Your therapist will start the session when you are both ready.':
    'Seu terapeuta vai iniciar a sessão quando vocês dois estiverem prontos.',
  'Leave the session? This ends the call with your therapist.':
    'Sair da sessão? Isso encerra a chamada com seu terapeuta.',
  'Stay': 'Ficar',
  'Connecting to {name}…': 'Conectando com {name}…',
  'Therapist video feed': 'Vídeo do terapeuta',
  'Starting camera…': 'Iniciando a câmera…',
  'Camera blocked': 'Câmera bloqueada',
  'No camera': 'Sem câmera',
  'Your therapist is starting your session': 'Seu terapeuta está iniciando a sua sessão',
  'Put on your headphones, close your eyes, and get comfortable.':
    'Coloque os fones, feche os olhos e fique confortável.',
  'Starting in': 'Começa em',
  'Your therapist is speaking': 'Seu terapeuta está falando',
  'Leaving now ends your session with your therapist. Are you sure?':
    'Sair agora encerra sua sessão com o terapeuta. Tem certeza?',
  'Enter your email address first.': 'Digite seu e-mail primeiro.',
  'We could not send the link just now. Try again in a moment.':
    'Não foi possível enviar o link agora. Tente daqui a pouco.',
  'A company code looks like ACME-2026-K7. Check it with whoever gave it to you.':
    'Um código de empresa tem esta forma: ACME-2026-K7. Confira com quem te passou.',
  'We do not know this code yet. You can create your account without it and add it later.':
    'Ainda não conhecemos este código. Você pode criar a conta sem ele e adicioná-lo depois.',
  'A password needs at least {n} characters.': 'A senha precisa de pelo menos {n} caracteres.',
  'Type your password again.': 'Digite a senha novamente.',
  'The two passwords are not the same.': 'As duas senhas não são iguais.',
  'Repeat the password': 'Repita a senha',
  'Not running yet — your answer is recorded for when it is.':
    'Ainda não está em funcionamento — a sua resposta fica registrada para quando estiver.',
  'Choose a new password':
    'Escolha uma nova senha',
  'You opened a link from your email, so you do not need the old password.':
    'Você abriu um link do seu e-mail, então não precisa da senha antiga.',
  'New password':
    'Nova senha',
  'Save the new password':
    'Salvar a nova senha',
  'Saving…':
    'Salvando…',
  'Your password is changed.':
    'A sua senha foi alterada.',
  'You are signed in. Use the new password next time.':
    'Você já está conectado. Use a nova senha na próxima vez.',
  'This link has expired.':
    'Este link expirou.',
  'Ask for a new one from the sign-in page.':
    'Peça um novo na página de acesso.',
  'Go to sign in':
    'Ir para o acesso',
  'This address already has an account. Sign in instead, or ask for a new password if you have forgotten it.':
    'Este endereço já tem uma conta. Entre com ela, ou peça uma nova senha se tiver esquecido.',
  'That email and password do not match an account.':
    'Este e-mail e esta senha não correspondem a uma conta.',
  'This account still has to be confirmed. Open the link in the email we sent you.':
    'Esta conta ainda precisa ser confirmada. Abra o link do e-mail que enviamos.',
  'That password is too short.':
    'Esta senha é curta demais.',
  'Too many attempts just now. Wait a minute and try again.':
    'Muitas tentativas agora há pouco. Espere um minuto e tente de novo.',
  'We could not reach goodloop. Check your connection and try again.':
    'Não conseguimos alcançar a goodloop. Verifique a sua conexão e tente de novo.',
  '{company} is paused on goodloop right now. Ask your HR contact, or create your account without the code and add it later.':
    'A {company} está pausada na goodloop neste momento. Fale com o seu contato de RH, ou crie a conta sem o código e adicione depois.',
  'This company only accepts addresses it has approved, and {email} is not one of them. Ask your HR contact to add it — or leave the code out and create your account on your own.':
    'Esta empresa só aceita os endereços que aprovou, e {email} não é um deles. Peça ao RH para incluí-lo — ou deixe o código em branco e crie sua conta por conta própria.',
  'This company only accepts addresses it has approved, and this one is not among them. Ask your HR contact to add it, or create your account without the code.':
    'Esta empresa só aceita os endereços que aprovou, e este não está entre eles. Peça ao RH para incluí-lo, ou crie sua conta sem o código.',
  /* ---- a porta fechada: uma conta de funcionário pertence a uma empresa
     e a um endereço que essa empresa aprovou (auth/signupPolicy.ts,
     supabase/48) ---- */
  'Company code (from HR)': 'Código da empresa (do RH)',
  'Sessions to listen to on my own — needs my company code':
    'Sessões para ouvir por conta própria — precisa do código da minha empresa',
  'Enter the company code your employer gave you.': 'Informe o código da empresa que a sua empresa lhe deu.',
  'This company has not opened its list of addresses yet, so nobody can register with its code. Ask your HR contact to add you to it.':
    'Esta empresa ainda não abriu a sua lista de endereços, então ninguém consegue se cadastrar com o código dela. Peça ao seu contato de RH para incluir você.',
  'This company only accepts addresses it has approved, and {email} is not one of them. Ask your HR contact to add it.':
    'Esta empresa só aceita os endereços que aprovou, e {email} não é um deles. Peça ao RH para incluí-lo.',
  'This company only accepts addresses it has approved, and this one is not among them. Ask your HR contact to add it.':
    'Esta empresa só aceita os endereços que aprovou, e este não está entre eles. Peça ao RH para incluí-lo.',
  '{company} is paused on goodloop right now, so its code does not open an account. Ask your HR contact.':
    'A {company} está pausada na goodloop neste momento, então o código dela não abre nenhuma conta. Fale com o seu contato de RH.',
  'We do not know this code. Check it with whoever gave it to you — an account needs a company code that works.':
    'Não conhecemos este código. Confira com quem o deu a você: para criar uma conta é preciso um código de empresa válido.',
  'We could not check your address with your company just now. Try again in a moment.':
    'Não conseguimos verificar o seu endereço com a sua empresa agora. Tente daqui a pouco.',
  'An account needs the company code your employer gave you. Ask your HR contact for it.':
    'Para criar uma conta é preciso o código da empresa que a sua empresa lhe deu. Peça ao seu contato de RH.',
  'Promo code (optional)': 'Código promocional (opcional)',
  'Checking the code…': 'Verificando o código…',
  'Promo code accepted — {pct}% off.': 'Código válido — {pct}% de desconto.',
  'This promo code is not valid. Check it, or leave the field empty.':
    'Este código promocional não é válido. Confira ou deixe o campo vazio.',
  'Partners': 'Parceiros',
  'Offers and discounts from goodloop partners.': 'Ofertas e descontos dos parceiros da goodloop.',
  'No partner offers yet.': 'Ainda não há ofertas de parceiros.',
  'The offers could not be loaded just now. Try again in a moment.': 'Não foi possível carregar as ofertas agora. Tente daqui a pouco.',
  'Copy the code': 'Copiar o código',
  'Copied': 'Copiado',
  'Code': 'Código',
  'Go to the offer': 'Ir para a oferta',
  'Create the account for your company': 'Crie a conta da sua empresa',
  'What is this account for?': 'Para que serve esta conta?',
  'For me': 'Para mim',
  'Sessions to listen to on my own': 'Sessões para ouvir por conta própria',
  'I am a therapist': 'Sou terapeuta',
  'I see people through goodloop': 'Atendo pessoas pela goodloop',
  'Company code (required)': 'Código da empresa (obrigatório)',
  'Used to remember your preferences and suggest the right sessions.':
    'Serve para lembrar suas preferências e sugerir as sessões certas.',
  'Wellbeing check-ins': 'Check-ins de bem-estar',
  'Lets the app measure how you are doing over time. You can turn this off later.':
    'Permite que o app acompanhe como você está ao longo do tempo. Dá para desligar depois.',
  'If that address has an account, a reset link is on its way. Check your inbox.':
    'Se esse endereço tiver uma conta, o link de redefinição está a caminho. Confira sua caixa de entrada.',
  'Forgot your password?': 'Esqueceu a senha?',
  'Taking you to your app': 'Levando você para o seu app',
  'This account belongs to {surface}.': 'Esta conta pertence a {surface}.',
  'Sign in with another account': 'Entrar com outra conta',
  'This account is not set up yet': 'Esta conta ainda não está configurada',
  /* offline, antes de o perfil ter sido lido alguma vez (auth/auth.tsx) */
  'We cannot reach goodloop': 'Não conseguimos falar com a goodloop',
  'You are signed in, but your connection dropped before we could open your app. It will open by itself as soon as you are back online.':
    'Você está conectado, mas a internet caiu antes de conseguirmos abrir o seu app. Ele abre sozinho assim que você voltar a ficar online.',
  'It has no profile, so it has no app to open. Ask the goodloop team to finish setting it up.':
    'Ela não tem perfil, então não tem um app para abrir. Peça à equipe goodloop para concluir a configuração.',


  /* ---- the labels that reach t() through a variable ----------------------

     `t('Play')` is findable; `t(tb.label)` is not — the key lives in an array
     and a sweep of t() literals walks straight past it, which is why the tab
     bar still said "Home" in an otherwise translated app. Mood levels, WHO-5
     options, the intake answers and the Profile tutorial all arrive this way.
     The tag vocabulary in data/tags.ts does NOT: it is editorial metadata for
     the admin console, authored in Italian, and no person using the app ever
     sees it. */
  'A little, often': 'Pouco, com frequência',
  'A pathway is a multi-week journey — the sessions build on each other. No pressure: go at your own speed.':
    'Um percurso dura várias semanas e as sessões se apoiam umas nas outras. Sem pressa: siga no seu ritmo.',
  'All of the time': 'O tempo todo',
  'At no time': 'Em nenhum momento',
  'Being more productive': 'Ser mais produtivo',
  'Check-ins': 'Check-ins',
  'Connect with a therapist for guided sessions. They lead the experience while you listen. Your therapist can also prescribe sessions for you to do on your own.':
    'Conecte-se a um terapeuta para sessões guiadas: ele conduz enquanto você escuta. O seu terapeuta também pode indicar sessões para você fazer sozinho.',
  'Difficulty concentrating': 'Dificuldade de concentração',
  'End of workday': 'Fim do expediente',
  'Evening': 'Noite',
  'Exhausted': 'Exausto',
  'Feeling calmer': 'Ficar mais calmo',
  'Feeling overwhelmed by demands': 'Sobrecarregado pelas demandas',
  'Finding balance': 'Encontrar equilíbrio',
  'Good': 'Bom',
  'goodloop uses stereo audio technology. Always use wired stereo headphones for the full experience.':
    'A goodloop usa tecnologia de áudio em estéreo. Use sempre fones estéreo com fio para a experiência completa.',
  'Great': 'Ótimo',
  'Home': 'Início',
  'How goodloop Works': 'Como funciona a goodloop',
  'Less than half the time': 'Menos da metade do tempo',
  'Low energy, feeling drained': 'Pouca energia, me sentindo esgotado',
  'Lunch break': 'Hora do almoço',
  'Mind racing': 'Mente acelerada',
  'More than half the time': 'Mais da metade do tempo',
  'Morning': 'Manhã',
  'Most of the time': 'Na maior parte do tempo',
  'Motivation': 'Motivação',
  'Need to disconnect': 'Preciso desligar',
  'Nervous before a meeting': 'Nervoso antes de uma reunião',
  'Normal': 'Normal',
  'Overwhelmed by tasks': 'Soterrado de tarefas',
  'Your data, your control.': 'Seus dados, sob o seu controle.',
  'goodloop is built to LGPD and GDPR standards. What you listen to and how you say you feel is yours: it is never sold, never shown to your employer, and never shared with a therapist unless you ask for it.':
    'A goodloop segue os padrões da LGPD e do GDPR. O que você escuta e como você diz que está é seu: nunca é vendido, nunca é mostrado à sua empresa e só é compartilhado com um terapeuta se você pedir.',
  'What we keep': 'O que guardamos',
  'Your account, the sessions you play and the check-ins you fill in — nothing else.':
    'Sua conta, as sessões que você ouve e os check-ins que você preenche. Nada além disso.',
  'Your company sees': 'A sua empresa vê',
  'Anonymous aggregate figures only, and only above a threshold that cannot identify anyone.':
    'Apenas números agregados e anônimos, e só acima de um limite que não permite identificar ninguém.',
  'You can stop': 'Você pode parar',
  'Withdraw a consent or export everything from Profile → Privacy & Data, at any time.':
    'Retire um consentimento ou exporte tudo em Perfil → Privacidade e dados, quando quiser.',
  'I have read and accept the Terms and the Privacy Policy.':
    'Li e aceito os Termos e a Política de Privacidade.',
  'Accept & continue': 'Aceitar e continuar',
  'Your sessions together will be listed here.': 'As sessões de vocês vão aparecer aqui.',
  'Goals you agree on with your therapist appear here.': 'Os objetivos que você combinar com seu terapeuta aparecem aqui.',
  'One method, two ways to use it': 'Um método, dois jeitos de usar',
  'Your company gives you both. Most days you open goodloop on your own; when you want someone with you, the same method is delivered by a licensed professional.':
    'A sua empresa oferece os dois. Na maioria dos dias você abre a goodloop sozinho; quando quiser alguém junto, o mesmo método vem com um profissional habilitado.',
  'On your own': 'Sozinho',
  'Short guided audio sessions for the day you are having — 6, 12 or 24 minutes, whenever you want them, with nobody to ask.':
    'Sessões curtas de áudio guiado para o dia que você está tendo — 6, 12 ou 24 minutos, quando quiser, sem precisar pedir a ninguém.',
  'With a professional': 'Com um profissional',
  'Included in your plan: sessions with a licensed psychologist, booked and held inside the app.':
    'Incluído no seu plano: sessões com um psicólogo habilitado, agendadas e realizadas dentro do app.',
  'Available with your company’s extended plan: sessions with a licensed psychologist, booked and held inside the app.':
    'Disponível com o plano estendido da sua empresa: sessões com um psicólogo habilitado, agendadas e realizadas dentro do app.',
  'Made for your working day': 'Pensado para o seu dia de trabalho',
  'Put your headphones on, choose how long you have, and just listen: the voice and the sound guide you. Nothing to read, nothing to answer, and your company is never told what you chose.':
    'Coloque os fones, escolha quanto tempo você tem e é só ouvir: a voz e a trilha sonora guiam você. Nada para ler, nada para responder, e sua empresa não fica sabendo o que você escolheu.',
  'Before something difficult': 'Antes de um momento difícil',
  'A meeting that worries you, a call you have been putting off.': 'Uma reunião que preocupa, uma ligação que você vem adiando.',
  'After something unexpected': 'Depois de um imprevisto',
  'Something that went wrong and is still sitting on your shoulders.': 'Algo que deu errado e ainda pesa nos seus ombros.',
  'At the end of the day': 'No fim do dia',
  'To close the working day and not take it home with you.': 'Para fechar o expediente e não levar o trabalho para casa.',
  'Made of sound': 'Feito de som',
  'Each session combines six audio elements, built with psychologists to help you relax in the time you have.':
    'Cada sessão combina seis elementos de áudio, criados com psicólogos para ajudar você a relaxar no tempo que tem.',
  'A voice that takes you from beginning to end.': 'Uma voz que conduz você do começo ao fim.',
  'Background sound that makes the room the session happens in.': 'Sons de fundo que criam o ambiente da sessão.',
  'A rhythm to breathe along with.': 'Um ritmo para respirar junto.',
  'Guided visualisation': 'Visualização guiada',
  'A scene to picture in detail.': 'Uma cena para imaginar em detalhes.',
  'A sound that moves from one ear to the other, at a steady rhythm.': 'Um som que vai de um ouvido ao outro, num ritmo regular.',
  'Different frequencies in each ear. That is why you need headphones.': 'Frequências diferentes em cada ouvido. Por isso, use fones.',
  'On your own, goodloop supports your wellbeing, but it is not medical or psychological care and does not replace that care.':
    'Por conta própria, a goodloop apoia o seu bem-estar, mas não é cuidado médico ou psicológico e não substitui esse cuidado.',
  'Put your headphones on, choose a length and listen — the voice and the sound around it do the work. Nothing to read, nothing to answer, and nobody is told what you chose.':
    'Coloque os fones, escolha uma duração e escute: a voz e o som ao redor fazem o trabalho. Nada para ler, nada para responder, e ninguém fica sabendo o que você escolheu.',
  'Before': 'Antes',
  'A meeting you are dreading, a call you have been putting off.': 'Uma reunião que você teme, uma ligação que vem adiando.',
  'After': 'Depois',
  'Something that went badly, and is still in your shoulders.': 'Algo que deu errado e ainda está nos seus ombros.',
  'At the end': 'No fim do dia',
  'Closing the day so it does not follow you home.': 'Fechar o dia para ele não ir junto para casa.',
  'Not belief. Neuroscience.': 'Não é crença. É neurociência.',
  'goodloop does not invent new science — it orchestrates what already works. Six phases, built from established clinical techniques and delivered as sound.':
    'A goodloop não inventa ciência nova: ela organiza o que já funciona. Seis fases, construídas sobre técnicas clínicas consolidadas e entregues como som.',
  'bilateral stimulation': 'estimulação bilateral',
  'Polyvagal theory': 'Teoria polivagal',
  'nervous-system regulation': 'regulação do sistema nervoso',
  'Binaural beats': 'Batimentos binaurais',
  'calibrated frequencies': 'frequências calibradas',
  'Guided breathing': 'Respiração guiada',
  'parasympathetic activation': 'ativação parassimpática',
  'stress and regulation': 'estresse e regulação',
  'emotional tolerance': 'tolerância emocional',
  'The body knows how to process — when given the space.': 'O corpo sabe processar, quando recebe espaço.',
  'Giampiero Varetti · Clinical psychologist · Creator of the methodology · 30+ years of practice':
    'Giampiero Varetti · Psicólogo clínico · Criador da metodologia · 30+ anos de prática',
  'goodloop supports your wellbeing — it is not medical or psychological care and never replaces it.':
    'A goodloop apoia o seu bem-estar: não é cuidado médico ou psicológico e nunca o substitui.',
  'Press play and listen': 'Aperte play e escute',
  'goodloop is a library of short guided audio sessions for your wellbeing. Put your headphones on, choose one, and listen — a voice and the sound around it do the work. Six, twelve or twenty-four minutes, whichever fits the day you are having.':
    'A goodloop é uma biblioteca de sessões curtas de áudio guiado para o seu bem-estar. Coloque os fones, escolha uma e escute: a voz e o som ao redor fazem o trabalho. Seis, doze ou vinte e quatro minutos, o que couber no seu dia.',
  'Your therapist, inside the app': 'Seu terapeuta, dentro do app',
  'If you are working with a therapist, this is where you meet: the sessions they assign you appear under Therapist, and your video appointments happen there too. goodloop supports your wellbeing — it is not medical or psychological care and never replaces it.':
    'Se você faz acompanhamento com um terapeuta, é aqui que vocês se encontram: as sessões que ele indica aparecem em Terapeuta, e as videochamadas de vocês acontecem ali também. A goodloop apoia o seu bem-estar: não é cuidado médico ou psicológico e nunca o substitui.',
  'The science behind the listening': 'A ciência por trás da escuta',
  'Phases, frequencies and voice are built on research in psychology and the neuroscience of sound, and tuned session by session by Giampiero. Nothing you hear is there by accident.':
    'Fases, frequências e voz são construídas sobre pesquisa em psicologia e neurociência do som, e ajustadas sessão por sessão por Giampiero. Nada do que você ouve está ali por acaso.',
  'Recovering my energy': 'Recuperar minha energia',
  'Six, twelve or twenty-four minutes': 'Seis, doze ou vinte e quatro minutos',
  'So-so': 'Mais ou menos',
  'Some of the time': 'Parte do tempo',
  'Tense, agitated': 'Tenso, agitado',
  'The screen goes dark by design. Close your eyes, listen, and let the audio do the work.':
    'A tela escurece de propósito. Feche os olhos, escute e deixe o áudio trabalhar.',
  'Tough': 'Difícil',
  'Trouble disconnecting from work': 'Dificuldade de desligar do trabalho',
  'Unmotivated': 'Sem motivação',
  'Want to feel stronger': 'Quero me sentir mais forte',
  'Want to grow and build resilience': 'Quero crescer e ganhar resiliência',
  'Weekly and monthly check-ins live in the Progress tab. Less than a minute, and completely optional.':
    'Os check-ins semanais e mensais ficam na aba Progresso. Menos de um minuto, e totalmente opcionais.',
  'What happens during a session': 'O que acontece durante uma sessão',
  'Why headphones matter': 'Por que os fones importam',
  'Your pathway': 'O seu percurso',
  'goodloop is a library of short guided audio sessions. Put your headphones on, choose one, and listen — a voice and the sound around it do the work. Nothing to read, nothing to answer.':
    'A goodloop é uma biblioteca de sessões de áudio guiadas e curtas. Coloque os fones, escolha uma e escute: a voz e o som ao redor fazem o trabalho. Nada para ler, nada para responder.',
  'Every session is built in phases: it settles you, it does its work, and it brings you back. Pick the length that fits the day you are having — the short one is a whole session, not a taste of one.':
    'Cada sessão é construída em fases: ela acalma você, faz o seu trabalho e traz você de volta. Escolha a duração que cabe no dia que você está tendo — a curta é uma sessão inteira, não uma amostra.',
  'A few minutes on most days does more than one long session now and then. You can note how you feel before and after and watch it move. goodloop supports your wellbeing — it is not medical or psychological care and does not replace it.':
    'Alguns minutos quase todos os dias fazem mais do que uma sessão longa de vez em quando. Você pode anotar como se sente antes e depois e acompanhar a mudança. A goodloop apoia o seu bem-estar — não é cuidado médico ou psicológico e não substitui nenhum dos dois.',
}
