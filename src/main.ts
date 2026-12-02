import './style.css';
import type { Message } from './types/chat';
import { QUICK_PROMPTS } from './bot/botEngine';
import { formatMessageText, formatTime } from './utils/formatter';
import { sounds } from './utils/audio';

const API_BASE_URL = 'http://127.0.0.1:8000';
const SESSION_STORAGE_KEY = 'nova_session_id';
const CHAT_SESSION_STORAGE_KEY = 'nova_chat_session_id';
const AUTHENTICATED_USER_KEY = 'nova_authenticated_user';

interface ChatSessionResponse {
  success?: boolean;
  message: string;
  session_id: string;
  session_token: string;
  conversations?: Conversation[];
  user: {
    id: number;
    name: string;
  };
}

interface Conversation {
  session_id: string;
  title: string;
  messages: {
    role: 'user' | 'assistant';
    content: string;
  }[];
}

interface ChatResponse {
  pergunta: string;
  palavras_chave: string[];
  artigos: {
    titulo: string;
    conteudo: string;
    pontuacao: number;
    fonte_api: string;
  }[];
  total: number;
}

function isChatSessionResponse(value: unknown): value is ChatSessionResponse {
  return typeof value === 'object'
    && value !== null
    && 'message' in value
    && typeof value.message === 'string'
    && 'session_id' in value
    && typeof value.session_id === 'string'
    && 'session_token' in value
    && typeof value.session_token === 'string'
    && (!('conversations' in value) || (Array.isArray(value.conversations)
      && value.conversations.every((conversation) => typeof conversation === 'object'
        && conversation !== null
        && 'session_id' in conversation
        && typeof conversation.session_id === 'string'
        && 'title' in conversation
        && typeof conversation.title === 'string'
        && 'messages' in conversation
        && Array.isArray(conversation.messages)
        && conversation.messages.every((message: unknown) => typeof message === 'object'
          && message !== null
          && 'role' in message
          && (message.role === 'user' || message.role === 'assistant')
          && 'content' in message
          && typeof message.content === 'string'))))
    && 'user' in value
    && typeof value.user === 'object'
    && value.user !== null
    && 'id' in value.user
    && typeof value.user.id === 'number'
    && 'name' in value.user
    && typeof value.user.name === 'string';
}

function isChatResponse(value: unknown): value is ChatResponse {
  return typeof value === 'object'
    && value !== null
    && 'pergunta' in value
    && typeof value.pergunta === 'string'
    && 'palavras_chave' in value
    && Array.isArray(value.palavras_chave)
    && value.palavras_chave.every((keyword) => typeof keyword === 'string')
    && 'artigos' in value
    && Array.isArray(value.artigos)
    && value.artigos.every((article) => typeof article === 'object'
      && article !== null
      && 'titulo' in article
      && typeof article.titulo === 'string'
      && 'conteudo' in article
      && typeof article.conteudo === 'string'
      && 'pontuacao' in article
      && typeof article.pontuacao === 'number'
      && 'fonte_api' in article
      && typeof article.fonte_api === 'string')
    && 'total' in value
    && typeof value.total === 'number';
}

class ChatApp {
  private messages: Message[] = [];
  private conversations: Conversation[] = [];
  private currentConversation: Conversation | null = null;
  private previousConversation: Conversation | null = null;
  private isTyping: boolean = false;
  private currentTheme: 'dark' | 'light' = 'dark';

  // DOM elements
  private appEl!: HTMLElement;
  private messagesContainer!: HTMLElement;
  private conversationHistoryEl!: HTMLElement;
  private conversationListEl!: HTMLElement;
  private chatForm!: HTMLFormElement;
  private chatInput!: HTMLTextAreaElement;
  private sendBtn!: HTMLButtonElement;
  private quickPromptsContainer!: HTMLElement;
  private themeBtn!: HTMLButtonElement;
  private soundBtn!: HTMLButtonElement;
  private exportBtn!: HTMLButtonElement;
  private clearBtn!: HTMLButtonElement;
  private authStatusEl!: HTMLElement;
  private ticketDialog!: HTMLDialogElement;
  private ticketForm!: HTMLFormElement;
  private ticketTitleInput!: HTMLInputElement;
  private ticketCategoryInput!: HTMLInputElement;
  private ticketDescriptionInput!: HTMLTextAreaElement;
  private ticketStatusEl!: HTMLElement;
  private ticketSubmitBtn!: HTMLButtonElement;
  private approvalDialog!: HTMLDialogElement;
  private approvalForm!: HTMLFormElement;
  private approvalTicketIdInput!: HTMLInputElement;
  private approvalStatusEl!: HTMLElement;
  private approvalSubmitBtn!: HTMLButtonElement;
  private followupDialog!: HTMLDialogElement;
  private followupForm!: HTMLFormElement;
  private followupTicketIdInput!: HTMLInputElement;
  private followupCommentInput!: HTMLTextAreaElement;
  private followupStatusEl!: HTMLElement;
  private followupSubmitBtn!: HTMLButtonElement;

  constructor() {
    this.initTheme();
    this.renderLayout();
    this.bindElements();
    this.loadChatHistory();
    this.bindEvents();
  }

  private initTheme(): void {
    const savedTheme = localStorage.getItem('nova_theme') as 'dark' | 'light' | null;
    this.currentTheme = savedTheme || (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
    document.documentElement.setAttribute('data-theme', this.currentTheme);
  }

  private toggleTheme(): void {
    this.currentTheme = this.currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', this.currentTheme);
    localStorage.setItem('nova_theme', this.currentTheme);
    this.updateThemeButtonIcon();
  }

  private updateThemeButtonIcon(): void {
    if (!this.themeBtn) return;
    this.themeBtn.innerHTML = this.currentTheme === 'dark' 
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;
    this.themeBtn.title = `Switch to ${this.currentTheme === 'dark' ? 'Light' : 'Dark'} Mode`;
  }

  private toggleSound(): void {
    sounds.enabled = !sounds.enabled;
    localStorage.setItem('nova_sound', String(sounds.enabled));
    this.updateSoundButtonIcon();
  }

  private updateSoundButtonIcon(): void {
    if (!this.soundBtn) return;
    this.soundBtn.innerHTML = sounds.enabled
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
    this.soundBtn.title = sounds.enabled ? 'Mute Sounds' : 'Unmute Sounds';
  }

  private renderLayout(): void {
    const savedSound = localStorage.getItem('nova_sound');
    if (savedSound !== null) {
      sounds.enabled = savedSound === 'true';
    }

    this.appEl = document.getElementById('app')!;
    this.appEl.innerHTML = `
      <header class="chat-header">
        <div class="bot-profile">
          <div class="bot-avatar-wrapper">
            <span>🤖</span>
            <span class="status-dot"></span>
          </div>
          <div class="bot-info">
            <h2>Assistente GLPI</h2>
            <p>Suporte e consulta à base de conhecimento</p>
            <p id="auth-status" class="auth-status" role="status" aria-live="polite">Não autenticado</p>
          </div>
        </div>
        <div class="header-actions">
          <button id="sound-btn" class="icon-btn" aria-label="Toggle sound"></button>
          <button id="theme-btn" class="icon-btn" aria-label="Toggle theme"></button>
          <button id="export-btn" class="icon-btn" title="Export Chat" aria-label="Export chat">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
              <polyline points="7 10 12 15 17 10"></polyline>
              <line x1="12" y1="15" x2="12" y2="3"></line>
            </svg>
          </button>
          <button id="clear-btn" class="icon-btn" title="Clear Chat" aria-label="Clear chat">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"></polyline>
              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            </svg>
          </button>
        </div>
      </header>

      <div class="chat-workspace">
        <aside id="conversation-history" class="conversation-history" aria-label="Conversas anteriores" hidden>
          <h3>Conversas anteriores</h3>
          <nav id="conversation-list" class="conversation-list" aria-label="Histórico de conversas"></nav>
        </aside>
        <div class="chat-main">
          <main id="chat-messages" class="chat-messages" aria-live="polite"></main>

          <section id="quick-prompts" class="quick-prompts-container" aria-label="Quick prompts"></section>

          <footer class="chat-input-area">
            <form id="chat-form" class="input-form">
              <textarea
                id="chat-input"
                class="chat-input"
                placeholder="Digite seu username para começar..."
                rows="1"
                maxlength="4000"
                required
              ></textarea>
              <button type="submit" id="send-btn" class="send-btn" aria-label="Send message">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
              </button>
            </form>
            <div class="input-helper">
              <span>Enter to send, Shift+Enter for new line</span>
              <span id="char-count">0 chars</span>
            </div>
          </footer>
        </div>
      </div>

      <dialog id="ticket-dialog" class="ticket-dialog" aria-labelledby="ticket-dialog-title">
        <form id="ticket-form" class="ticket-form">
          <div class="ticket-dialog-header">
            <div>
              <h2 id="ticket-dialog-title">Abrir chamado</h2>
              <p>Preencha os dados para registrar sua solicitação.</p>
            </div>
            <button type="button" id="ticket-close-btn" class="ticket-close-btn" aria-label="Fechar">×</button>
          </div>
          <label class="ticket-field">
            <span>Título</span>
            <input id="ticket-title" name="title" type="text" maxlength="255" required>
          </label>
          <label class="ticket-field">
            <span>Categoria</span>
            <input id="ticket-category" name="category" type="text" maxlength="255" required>
          </label>
          <label class="ticket-field">
            <span>Descrição</span>
            <textarea id="ticket-description" name="description" maxlength="10000" rows="5" required></textarea>
          </label>
          <p id="ticket-status" class="ticket-status" role="status" aria-live="polite"></p>
          <div class="ticket-dialog-actions">
            <button type="button" id="ticket-cancel-btn" class="ticket-cancel-btn">Cancelar</button>
            <button type="submit" id="ticket-submit-btn" class="ticket-submit-btn">Enviar chamado</button>
          </div>
        </form>
      </dialog>

      <dialog id="approval-dialog" class="ticket-dialog" aria-labelledby="approval-dialog-title">
        <form id="approval-form" class="ticket-form">
          <div class="ticket-dialog-header">
            <div>
              <h2 id="approval-dialog-title">Aprovar chamado</h2>
              <p>Informe o ID do chamado que deseja aprovar.</p>
            </div>
            <button type="button" id="approval-close-btn" class="ticket-close-btn" aria-label="Fechar">×</button>
          </div>
          <label class="ticket-field">
            <span>ID do chamado</span>
            <input id="approval-ticket-id" name="ticketId" type="number" min="1" step="1" required>
          </label>
          <p id="approval-status" class="ticket-status" role="status" aria-live="polite"></p>
          <div class="ticket-dialog-actions">
            <button type="button" id="approval-cancel-btn" class="ticket-cancel-btn">Cancelar</button>
            <button type="submit" id="approval-submit-btn" class="ticket-submit-btn">Aprovar chamado</button>
          </div>
        </form>
      </dialog>

      <dialog id="followup-dialog" class="ticket-dialog" aria-labelledby="followup-dialog-title">
        <form id="followup-form" class="ticket-form">
          <div class="ticket-dialog-header">
            <div>
              <h2 id="followup-dialog-title">Adicionar acompanhamento</h2>
              <p>Informe o chamado e o comentário que deseja adicionar.</p>
            </div>
            <button type="button" id="followup-close-btn" class="ticket-close-btn" aria-label="Fechar">×</button>
          </div>
          <label class="ticket-field">
            <span>ID do chamado</span>
            <input id="followup-ticket-id" name="ticketId" type="number" min="1" step="1" required>
          </label>
          <label class="ticket-field">
            <span>Comentário</span>
            <textarea id="followup-comment" name="comment" maxlength="10000" rows="5" required></textarea>
          </label>
          <p id="followup-status" class="ticket-status" role="status" aria-live="polite"></p>
          <div class="ticket-dialog-actions">
            <button type="button" id="followup-cancel-btn" class="ticket-cancel-btn">Cancelar</button>
            <button type="submit" id="followup-submit-btn" class="ticket-submit-btn">Enviar comentário</button>
          </div>
        </form>
      </dialog>
    `;
  }

  private bindElements(): void {
    this.messagesContainer = document.getElementById('chat-messages')!;
    this.conversationHistoryEl = document.getElementById('conversation-history')!;
    this.conversationListEl = document.getElementById('conversation-list')!;
    this.chatForm = document.getElementById('chat-form') as HTMLFormElement;
    this.chatInput = document.getElementById('chat-input') as HTMLTextAreaElement;
    this.sendBtn = document.getElementById('send-btn') as HTMLButtonElement;
    this.quickPromptsContainer = document.getElementById('quick-prompts')!;
    this.themeBtn = document.getElementById('theme-btn') as HTMLButtonElement;
    this.soundBtn = document.getElementById('sound-btn') as HTMLButtonElement;
    this.exportBtn = document.getElementById('export-btn') as HTMLButtonElement;
    this.clearBtn = document.getElementById('clear-btn') as HTMLButtonElement;
    this.authStatusEl = document.getElementById('auth-status')!;
    this.ticketDialog = document.getElementById('ticket-dialog') as HTMLDialogElement;
    this.ticketForm = document.getElementById('ticket-form') as HTMLFormElement;
    this.ticketTitleInput = document.getElementById('ticket-title') as HTMLInputElement;
    this.ticketCategoryInput = document.getElementById('ticket-category') as HTMLInputElement;
    this.ticketDescriptionInput = document.getElementById('ticket-description') as HTMLTextAreaElement;
    this.ticketStatusEl = document.getElementById('ticket-status')!;
    this.ticketSubmitBtn = document.getElementById('ticket-submit-btn') as HTMLButtonElement;
    this.approvalDialog = document.getElementById('approval-dialog') as HTMLDialogElement;
    this.approvalForm = document.getElementById('approval-form') as HTMLFormElement;
    this.approvalTicketIdInput = document.getElementById('approval-ticket-id') as HTMLInputElement;
    this.approvalStatusEl = document.getElementById('approval-status')!;
    this.approvalSubmitBtn = document.getElementById('approval-submit-btn') as HTMLButtonElement;
    this.followupDialog = document.getElementById('followup-dialog') as HTMLDialogElement;
    this.followupForm = document.getElementById('followup-form') as HTMLFormElement;
    this.followupTicketIdInput = document.getElementById('followup-ticket-id') as HTMLInputElement;
    this.followupCommentInput = document.getElementById('followup-comment') as HTMLTextAreaElement;
    this.followupStatusEl = document.getElementById('followup-status')!;
    this.followupSubmitBtn = document.getElementById('followup-submit-btn') as HTMLButtonElement;

    this.updateThemeButtonIcon();
    this.updateSoundButtonIcon();
    this.updateAuthenticationStatus();
    this.renderConversationHistory();
    this.renderQuickPrompts();
  }

  private renderConversationHistory(): void {
    this.conversationListEl.innerHTML = '';
    this.conversationHistoryEl.querySelector('.conversation-actions')?.remove();
    this.conversationHistoryEl.hidden = this.conversations.length === 0;
    this.appEl.classList.toggle('has-conversation-history', this.conversations.length > 0);

    const actions = document.createElement('div');
    actions.className = 'conversation-actions';

    const newConversationButton = document.createElement('button');
    newConversationButton.type = 'button';
    newConversationButton.className = 'conversation-item conversation-action';
    newConversationButton.textContent = '+ Nova conversa';
    newConversationButton.addEventListener('click', () => this.startNewConversation());
    actions.appendChild(newConversationButton);

    const previousConversationButton = document.createElement('button');
    previousConversationButton.type = 'button';
    previousConversationButton.className = 'conversation-item conversation-action';
    previousConversationButton.textContent = 'Voltar à conversa anterior';
    previousConversationButton.disabled = this.previousConversation === null;
    previousConversationButton.addEventListener('click', () => this.returnToPreviousConversation());
    actions.appendChild(previousConversationButton);
    this.conversationHistoryEl.insertBefore(actions, this.conversationListEl);

    this.conversations.forEach((conversation) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'conversation-item';
      button.textContent = conversation.title;
      button.title = conversation.title;
      button.setAttribute('aria-current', String(conversation.session_id === this.getChatSessionId()
        && this.currentConversation?.session_id === conversation.session_id));
      button.addEventListener('click', () => this.openConversation(conversation));
      this.conversationListEl.appendChild(button);
    });
  }

  private openConversation(conversation: Conversation, rememberCurrent: boolean = true): void {
    if (rememberCurrent && this.currentConversation?.session_id !== conversation.session_id) {
      this.previousConversation = this.currentConversation;
    }
    this.currentConversation = conversation;
    this.messages = conversation.messages.map((message, index) => ({
      id: `history-${conversation.session_id}-${index}`,
      sender: message.role === 'user' ? 'user' : 'bot',
      text: message.content,
      timestamp: Date.now() - (conversation.messages.length - index) * 1000
    }));
    localStorage.setItem(CHAT_SESSION_STORAGE_KEY, conversation.session_id);
    this.chatInput.placeholder = 'Digite sua mensagem...';
    this.saveChatHistory();
    this.renderAllMessages();
    this.renderConversationHistory();
  }

  private returnToPreviousConversation(): void {
    if (!this.previousConversation) return;

    const conversation = this.previousConversation;
    this.previousConversation = null;
    this.openConversation(conversation, false);
  }

  private startNewConversation(): void {
    if (this.currentConversation) {
      this.previousConversation = this.currentConversation;
    }
    this.currentConversation = null;
    this.createChatSessionId();
    this.messages = [{
      id: 'identity-prompt',
      sender: 'bot',
      text: this.getSessionId()
        ? 'Olá! Como posso ajudar com o GLPI?'
        : '👋 **Bem-vindo ao ChatBot do GLPI!**\n\nPara começar, envie seu username como primeira mensagem.',
      timestamp: Date.now()
    }];
    this.chatInput.placeholder = this.getSessionId()
      ? 'Digite sua mensagem...'
      : 'Digite seu username para começar...';
    this.saveChatHistory();
    this.renderAllMessages();
    this.renderConversationHistory();
  }

  private renderQuickPrompts(): void {
    this.quickPromptsContainer.innerHTML = '';
    QUICK_PROMPTS.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quick-prompt-btn';
      btn.innerHTML = `<span>${item.icon}</span> <span>${item.label}</span>`;
      btn.addEventListener('click', () => {
        if (!this.isTyping) {
          if (item.id === '1') {
            this.openTicketDialog();
          } else if (item.id === '4') {
            this.openFollowupDialog();
          } else if (item.id === '5') {
            this.openApprovalDialog();
          } else {
            this.handleSendMessage(item.prompt);
          }
        }
      });
      this.quickPromptsContainer.appendChild(btn);
    });
  }

  private bindEvents(): void {
    // Form submit
    this.chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = this.chatInput.value.trim();
      if (text && !this.isTyping) {
        this.handleSendMessage(text);
      }
    });

    // Keyboard handling in textarea
    this.chatInput.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const text = this.chatInput.value.trim();
        if (text && !this.isTyping) {
          this.handleSendMessage(text);
        }
      }
    });

    // Auto-resize textarea & character count
    const charCountEl = document.getElementById('char-count');
    this.chatInput.addEventListener('input', () => {
      this.chatInput.style.height = 'auto';
      this.chatInput.style.height = `${Math.min(this.chatInput.scrollHeight, 120)}px`;
      if (charCountEl) {
        charCountEl.textContent = `${this.chatInput.value.length} chars`;
      }
    });

    // Theme toggle
    this.themeBtn.addEventListener('click', () => this.toggleTheme());

    // Sound toggle
    this.soundBtn.addEventListener('click', () => this.toggleSound());

    // Clear chat
    this.clearBtn.addEventListener('click', () => {
      if (confirm('Are you sure you want to clear the chat history?')) {
        this.clearChat();
      }
    });

    // Export chat
    this.exportBtn.addEventListener('click', () => this.exportChat());

    this.ticketForm.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.handleTicketSubmit();
    });

    const closeTicketDialog = (): void => this.ticketDialog.close();
    document.getElementById('ticket-close-btn')!.addEventListener('click', closeTicketDialog);
    document.getElementById('ticket-cancel-btn')!.addEventListener('click', closeTicketDialog);

    this.approvalForm.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.handleApprovalSubmit();
    });

    const closeApprovalDialog = (): void => this.approvalDialog.close();
    document.getElementById('approval-close-btn')!.addEventListener('click', closeApprovalDialog);
    document.getElementById('approval-cancel-btn')!.addEventListener('click', closeApprovalDialog);

    this.followupForm.addEventListener('submit', (event) => {
      event.preventDefault();
      void this.handleFollowupSubmit();
    });

    const closeFollowupDialog = (): void => this.followupDialog.close();
    document.getElementById('followup-close-btn')!.addEventListener('click', closeFollowupDialog);
    document.getElementById('followup-cancel-btn')!.addEventListener('click', closeFollowupDialog);
  }

  private openTicketDialog(): void {
    this.ticketStatusEl.textContent = this.getSessionId()
      ? ''
      : 'Para enviar o chamado, autentique-se primeiro pelo chat. Seus dados continuarão preenchidos.';
    this.ticketDialog.showModal();
  }

  private async handleTicketSubmit(): Promise<void> {
    if (this.ticketSubmitBtn.disabled) return;

    const title = this.ticketTitleInput.value.trim();
    const category = this.ticketCategoryInput.value.trim();
    const description = this.ticketDescriptionInput.value.trim();

    if (!title || !category || !description) {
      this.ticketStatusEl.textContent = 'Preencha o título, a categoria e a descrição.';
      return;
    }

    this.ticketSubmitBtn.disabled = true;
    this.ticketStatusEl.textContent = 'Enviando chamado...';

    try {
      await this.createTicket(title, category, description);
      this.ticketStatusEl.textContent = 'Chamado aberto com sucesso.';
      this.ticketForm.reset();
    } catch (error) {
      this.ticketStatusEl.textContent = error instanceof Error
        ? error.message
        : 'Não foi possível abrir o chamado.';
    } finally {
      this.ticketSubmitBtn.disabled = false;
    }
  }

  private openApprovalDialog(): void {
    this.approvalStatusEl.textContent = this.getSessionId()
      ? ''
      : 'Para aprovar o chamado, autentique-se primeiro pelo chat.';
    this.approvalDialog.showModal();
  }

  private async handleApprovalSubmit(): Promise<void> {
    if (this.approvalSubmitBtn.disabled) return;

    const ticketId = Number(this.approvalTicketIdInput.value);
    if (!Number.isSafeInteger(ticketId) || ticketId < 1) {
      this.approvalStatusEl.textContent = 'Informe um ID de chamado válido.';
      return;
    }

    this.approvalSubmitBtn.disabled = true;
    this.approvalStatusEl.textContent = 'Enviando solicitação de aprovação...';

    try {
      await this.approveTicket(ticketId);
      this.approvalStatusEl.textContent = `Chamado #${ticketId} aprovado com sucesso.`;
      this.approvalForm.reset();
    } catch (error) {
      this.approvalStatusEl.textContent = error instanceof Error
        ? error.message
        : 'Não foi possível aprovar o chamado.';
    } finally {
      this.approvalSubmitBtn.disabled = false;
    }
  }

  private openFollowupDialog(): void {
    this.followupStatusEl.textContent = this.getSessionId()
      ? ''
      : 'Para adicionar um acompanhamento, autentique-se primeiro pelo chat.';
    this.followupDialog.showModal();
  }

  private async handleFollowupSubmit(): Promise<void> {
    if (this.followupSubmitBtn.disabled) return;

    const ticketId = Number(this.followupTicketIdInput.value);
    const comment = this.followupCommentInput.value.trim();
    if (!Number.isSafeInteger(ticketId) || ticketId < 1 || !comment) {
      this.followupStatusEl.textContent = 'Informe um ID de chamado válido e um comentário.';
      return;
    }

    this.followupSubmitBtn.disabled = true;
    this.followupStatusEl.textContent = 'Enviando comentário...';

    try {
      await this.addTicketFollowup(ticketId, comment);
      this.followupStatusEl.textContent = `Comentário adicionado ao chamado #${ticketId}.`;
      this.followupForm.reset();
    } catch (error) {
      this.followupStatusEl.textContent = error instanceof Error
        ? error.message
        : 'Não foi possível adicionar o acompanhamento.';
    } finally {
      this.followupSubmitBtn.disabled = false;
    }
  }

  private loadChatHistory(): void {
    if (this.getChatSessionId()) {
      this.chatInput.placeholder = 'Digite sua mensagem...';
    }

    const saved = localStorage.getItem('nova_chat_history');
    if (saved) {
      try {
        this.messages = JSON.parse(saved);
      } catch {
        this.messages = [];
      }
    }

    // Default welcome message if empty
    if (this.messages.length === 0) {
      this.messages.push({
        id: 'identity-prompt',
        sender: 'bot',
        text: this.getChatSessionId()
          ? 'Olá! Como posso ajudar com o GLPI?'
          : '👋 **Bem-vindo ao ChatBot do GLPI!**\n\nPara começar, envie seu username como primeira mensagem.',
        timestamp: Date.now()
      });
      this.saveChatHistory();
    } else if (!this.getChatSessionId() && !this.messages.some((message) => message.id === 'identity-prompt')) {
      this.messages.push({
        id: 'identity-prompt',
        sender: 'bot',
        text: 'Para iniciar uma sessão, envie seu username como primeira mensagem.',
        timestamp: Date.now()
      });
      this.saveChatHistory();
    }

    this.renderAllMessages();
  }

  private saveChatHistory(): void {
    localStorage.setItem('nova_chat_history', JSON.stringify(this.messages));
  }

  private renderAllMessages(): void {
    this.messagesContainer.innerHTML = '';
    this.messages.forEach((msg) => this.appendMessageDOM(msg));
    this.scrollToBottom();
  }

  private appendMessageDOM(msg: Message): void {
    const row = document.createElement('div');
    row.className = `message-row ${msg.sender}`;
    row.id = `msg-${msg.id}`;

    const avatar = document.createElement('div');
    avatar.className = `msg-avatar ${msg.sender}`;
    avatar.textContent = msg.sender === 'bot' ? '🤖' : '👤';

    const contentWrapper = document.createElement('div');
    contentWrapper.className = 'msg-content-wrapper';

    const bubble = document.createElement('div');
    bubble.className = 'message-bubble';
    bubble.innerHTML = formatMessageText(msg.text);

    const time = document.createElement('div');
    time.className = 'msg-time';
    time.textContent = formatTime(msg.timestamp);

    contentWrapper.appendChild(bubble);
    contentWrapper.appendChild(time);

    row.appendChild(avatar);
    row.appendChild(contentWrapper);

    this.messagesContainer.appendChild(row);
  }

  private showTypingIndicator(): void {
    const existing = document.getElementById('typing-indicator');
    if (existing) return;

    const row = document.createElement('div');
    row.className = 'typing-indicator-row';
    row.id = 'typing-indicator';

    row.innerHTML = `
      <div class="msg-avatar bot">🤖</div>
      <div class="typing-bubble">
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
      </div>
    `;

    this.messagesContainer.appendChild(row);
    this.scrollToBottom();
  }

  private hideTypingIndicator(): void {
    const existing = document.getElementById('typing-indicator');
    if (existing) {
      existing.remove();
    }
  }

  private scrollToBottom(): void {
    this.messagesContainer.scrollTop = this.messagesContainer.scrollHeight;
  }

  private getSessionId(): string | null {
    return localStorage.getItem(SESSION_STORAGE_KEY);
  }

  private getChatSessionId(): string | null {
    return localStorage.getItem(CHAT_SESSION_STORAGE_KEY);
  }

  private updateAuthenticationStatus(): void {
    const isAuthenticated = Boolean(this.getSessionId());
    const userName = localStorage.getItem(AUTHENTICATED_USER_KEY);

    this.authStatusEl.textContent = isAuthenticated
      ? `Autenticado${userName ? ` como ${userName}` : ''}`
      : 'Não autenticado';
    this.authStatusEl.classList.toggle('authenticated', isAuthenticated);
  }

  private createChatSessionId(): string {
    const sessionId = typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `session-${Date.now()}-${Math.random().toString(36).substring(2, 12)}`;
    localStorage.setItem(CHAT_SESSION_STORAGE_KEY, sessionId);
    return sessionId;
  }

  private async readApiResponse(response: Response): Promise<unknown> {
    const responseText = await response.text();
    let payload: unknown;

    try {
      payload = JSON.parse(responseText);
    } catch {
      payload = responseText;
    }

    if (!response.ok) {
      const detail = typeof payload === 'object' && payload !== null && 'detail' in payload
        ? payload.detail
        : null;
      const message = typeof detail === 'string'
        ? detail
        : `A API respondeu com erro HTTP ${response.status}.`;
      throw new Error(message);
    }

    if (typeof payload !== 'object' || payload === null) {
      throw new Error('A API retornou uma resposta inválida.');
    }

    return payload;
  }

  private async createTicket(title: string, category: string, description: string): Promise<void> {
    const authToken = this.getSessionId();
    if (!authToken) {
      throw new Error('Autentique-se primeiro enviando seu username pelo chat.');
    }

    const content = `Categoria: ${category}\n\n${description}`;
    if (content.length > 10000) {
      throw new Error('A descrição e a categoria juntas devem ter no máximo 10.000 caracteres.');
    }

    const response = await fetch(`${API_BASE_URL}/api/tickets`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ name: title, content })
    });

    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(AUTHENTICATED_USER_KEY);
      this.conversations = [];
      this.currentConversation = null;
      this.previousConversation = null;
      this.renderConversationHistory();
      this.updateAuthenticationStatus();
      throw new Error('A API não autorizou esta sessão. Autentique-se novamente pelo chat.');
    }

    await this.readApiResponse(response);
  }

  private async approveTicket(ticketId: number): Promise<void> {
    const authToken = this.getSessionId();
    if (!authToken) {
      throw new Error('Autentique-se primeiro enviando seu username pelo chat.');
    }

    const response = await fetch(`${API_BASE_URL}/api/v1/tickets/${ticketId}/approve`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`
      }
    });

    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(AUTHENTICATED_USER_KEY);
      this.conversations = [];
      this.renderConversationHistory();
      this.updateAuthenticationStatus();
      throw new Error('A API não autorizou esta sessão. Autentique-se novamente pelo chat.');
    }

    await this.readApiResponse(response);
  }

  private async addTicketFollowup(ticketId: number, comment: string): Promise<void> {
    const authToken = this.getSessionId();
    if (!authToken) {
      throw new Error('Autentique-se primeiro enviando seu username pelo chat.');
    }

    const response = await fetch(`${API_BASE_URL}/api/tickets/${ticketId}/followups`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ content: comment })
    });

    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(AUTHENTICATED_USER_KEY);
      this.conversations = [];
      this.currentConversation = null;
      this.previousConversation = null;
      this.renderConversationHistory();
      this.updateAuthenticationStatus();
      throw new Error('A API não autorizou esta sessão. Autentique-se novamente pelo chat.');
    }

    await this.readApiResponse(response);
  }

  private async readEventStream(response: Response, onToken: (text: string) => void): Promise<void> {
    if (!response.body) {
      throw new Error('A API retornou um fluxo de resposta vazio.');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let eventType = 'message';
    let data: string[] = [];

    const dispatchEvent = (): void => {
      if (data.length === 0) {
        eventType = 'message';
        return;
      }

      const eventData = data.join('\n');
      if (eventType === 'token') {
        let payload: unknown;
        try {
          payload = JSON.parse(eventData);
        } catch {
          throw new Error('A API retornou um token SSE inválido.');
        }

        if (typeof payload !== 'object' || payload === null || !('text' in payload) || typeof payload.text !== 'string') {
          throw new Error('A API retornou um token SSE inválido.');
        }
        onToken(payload.text);
      } else if (eventType === 'done') {
        let payload: unknown;
        try {
          payload = JSON.parse(eventData);
        } catch {
          throw new Error('A API retornou um evento SSE de conclusão inválido.');
        }

        if (typeof payload !== 'object' || payload === null) {
          throw new Error('A API retornou um evento SSE de conclusão inválido.');
        }
        if ('session_id' in payload && typeof payload.session_id === 'string') {
          localStorage.setItem(CHAT_SESSION_STORAGE_KEY, payload.session_id);
        }
      }

      eventType = 'message';
      data = [];
    };

    const processLine = (line: string): void => {
      const normalizedLine = line.endsWith('\r') ? line.slice(0, -1) : line;
      if (normalizedLine === '') {
        dispatchEvent();
        return;
      }
      if (normalizedLine.startsWith(':')) return;

      const separatorIndex = normalizedLine.indexOf(':');
      const field = separatorIndex === -1 ? normalizedLine : normalizedLine.slice(0, separatorIndex);
      let value = separatorIndex === -1 ? '' : normalizedLine.slice(separatorIndex + 1);
      if (value.startsWith(' ')) value = value.slice(1);

      if (field === 'event') {
        eventType = value;
      } else if (field === 'data') {
        data.push(value);
      }
    };

    while (true) {
      const { value, done } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });

      let lineBreakIndex = buffer.indexOf('\n');
      while (lineBreakIndex !== -1) {
        processLine(buffer.slice(0, lineBreakIndex));
        buffer = buffer.slice(lineBreakIndex + 1);
        lineBreakIndex = buffer.indexOf('\n');
      }

      if (done) {
        if (buffer.length > 0) processLine(buffer);
        dispatchEvent();
        break;
      }
    }
  }

  private async sendChatMessage(text: string, onToken: (text: string) => void): Promise<string> {
    const sessionId = this.getChatSessionId() ?? this.createChatSessionId();
    const authToken = this.getSessionId();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const response = await fetch(`${API_BASE_URL}/api/v1/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ message: text, session_id: sessionId })
    });
    if (response.status === 401 || response.status === 403) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(AUTHENTICATED_USER_KEY);
      this.conversations = [];
      this.currentConversation = null;
      this.previousConversation = null;
      this.renderConversationHistory();
      this.updateAuthenticationStatus();
      throw new Error('A API não autorizou esta sessão. Verifique a autenticação do backend.');
    }

    if (response.headers.get('content-type')?.includes('text/event-stream')) {
      if (!response.ok) {
        await this.readApiResponse(response);
      }
      await this.readEventStream(response, onToken);
      return '';
    }

    const payload = await this.readApiResponse(response);
    if (isChatSessionResponse(payload)) {
      if (payload.success === false) {
        throw new Error(payload.message || 'Não foi possível autenticar o usuário.');
      }

      localStorage.setItem(SESSION_STORAGE_KEY, payload.session_token);
      localStorage.setItem(CHAT_SESSION_STORAGE_KEY, payload.session_id);
      localStorage.setItem(AUTHENTICATED_USER_KEY, payload.user.name);
      this.conversations = payload.conversations ?? [];
      this.currentConversation = null;
      this.previousConversation = null;
      this.renderConversationHistory();
      this.chatInput.placeholder = 'Digite sua mensagem...';
      this.updateAuthenticationStatus();
      return `${payload.message}\n\n✅ **Usuário autenticado como ${payload.user.name}.**`;
    }

    if (!isChatResponse(payload)) {
      throw new Error('A API retornou uma resposta de chat inválida.');
    }
    const result = payload;

    if (result.artigos.length === 0) {
      return 'Não encontrei artigos relacionados à sua pergunta.';
    }

    const articles = result.artigos
      .map((article) => `**${article.titulo}**\n\n${article.conteudo}\n\n_Fonte: ${article.fonte_api} · Relevância: ${article.pontuacao}_`)
      .join('\n\n---\n\n');
    const keywords = result.palavras_chave.length > 0
      ? `\n\n**Palavras-chave:** ${result.palavras_chave.join(', ')}`
      : '';

    return `Encontrei ${result.total} artigo(s) relacionado(s):\n\n${articles}${keywords}`;
  }

  private appendBotMessage(text: string): Message {
    const botMsg: Message = {
      id: `bot-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      sender: 'bot',
      text,
      timestamp: Date.now()
    };

    this.messages.push(botMsg);
    this.appendMessageDOM(botMsg);
    this.saveChatHistory();
    this.scrollToBottom();
    return botMsg;
  }

  private updateBotMessage(message: Message): void {
    const row = document.getElementById(`msg-${message.id}`);
    const bubble = row?.querySelector('.message-bubble');
    if (!(bubble instanceof HTMLElement)) {
      throw new Error('Não foi possível atualizar a mensagem recebida.');
    }

    bubble.innerHTML = formatMessageText(message.text);
    this.saveChatHistory();
    this.scrollToBottom();
  }

  private async handleSendMessage(text: string): Promise<void> {
    if (!text || this.isTyping) return;

    // 1. Add User Message
    const userMsg: Message = {
      id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      sender: 'user',
      text: text,
      timestamp: Date.now()
    };

    this.messages.push(userMsg);
    this.appendMessageDOM(userMsg);
    this.saveChatHistory();
    this.scrollToBottom();
    sounds.playSend();

    // Reset input
    this.chatInput.value = '';
    this.chatInput.style.height = 'auto';
    const charCountEl = document.getElementById('char-count');
    if (charCountEl) charCountEl.textContent = '0 chars';

    // 2. Set Typing State
    this.isTyping = true;
    this.sendBtn.disabled = true;
    this.showTypingIndicator();

    try {
      let streamedMessage: Message | null = null;
      const response = await this.sendChatMessage(text, (token) => {
        if (!streamedMessage) {
          this.hideTypingIndicator();
          streamedMessage = this.appendBotMessage('');
        }

        streamedMessage.text += token;
        this.updateBotMessage(streamedMessage);
      });
      this.hideTypingIndicator();
      if (!streamedMessage && response) {
        this.appendBotMessage(response);
      } else if (!streamedMessage) {
        this.appendBotMessage('A API concluiu a resposta sem retornar texto.');
      }
      sounds.playReceive();
    } catch (error) {
      this.hideTypingIndicator();
      const detail = error instanceof Error ? error.message : 'Erro inesperado ao acessar o serviço.';
      this.appendBotMessage(`Não foi possível concluir sua solicitação: ${detail}`);
    } finally {
      this.isTyping = false;
      this.sendBtn.disabled = false;
      this.chatInput.focus();
    }
  }

  private clearChat(): void {
    this.messages = [];
    this.conversations = [];
    this.currentConversation = null;
    this.previousConversation = null;
    localStorage.removeItem('nova_chat_history');
    localStorage.removeItem(CHAT_SESSION_STORAGE_KEY);
    localStorage.removeItem(SESSION_STORAGE_KEY);
    localStorage.removeItem(AUTHENTICATED_USER_KEY);
    this.renderConversationHistory();
    this.updateAuthenticationStatus();
    sounds.playClear();
    this.loadChatHistory();
  }

  private exportChat(): void {
    if (this.messages.length === 0) {
      alert('No messages to export.');
      return;
    }

    const textContent = this.messages
      .map((m) => `[${new Date(m.timestamp).toLocaleString()}] ${m.sender.toUpperCase()}:\n${m.text}\n`)
      .join('\n----------------------------------------\n\n');

    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nova-chat-export-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
}

// Start application when DOM is ready
window.addEventListener('DOMContentLoaded', () => {
  new ChatApp();
});
