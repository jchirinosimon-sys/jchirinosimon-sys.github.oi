// ===== CONFIGURACIÃ“N GLOBAL =====

const API_BASE_URL = `${window.location.origin}/api`;
const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

/**
 * Realiza una peticiÃ³n fetch con el token de autenticaciÃ³n
 */
async function apiCall(endpoint, options = {}) {
    const token = localStorage.getItem('authToken');
    const headers = {
        ...options.headers
    };
    const isFormData = options.body instanceof FormData;

    if (!isFormData && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
    }

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: response.statusText }));
            throw new Error(error.error || `Error ${response.status}: ${response.statusText}`);
        }

        return await response.json();
    } catch (error) {
        // Si es un error de red o de parsing
        if (error instanceof TypeError) {
            throw new Error('No se puede conectar al servidor. Asegúrate de que está corriendo en puerto 5000');
        }
        throw error;
    }
}

function isImagePath(value) {
    return typeof value === 'string' && (
        value.startsWith('/uploads/') ||
        value.startsWith('http://') ||
        value.startsWith('https://') ||
        value.startsWith('data:image/')
    );
}

function resolveAssetUrl(value) {
    if (typeof value !== 'string') {
        return '';
    }

    if (value.startsWith('data:image/')) {
        return value;
    }

    if (value.startsWith('/uploads/')) {
        return `${API_ORIGIN}${value}`;
    }

    return value;
}

function renderAvatarMarkup(avatar, fallback = '👤', className = 'avatar-image') {
    if (isImagePath(avatar)) {
        return `<img src="${resolveAssetUrl(avatar)}" alt="Avatar" class="${className}">`;
    }

    if (!avatar || avatar === 'User' || avatar.includes('ð')) {
        return escapeHtml(fallback);
    }

    return escapeHtml(avatar);
}

function setAvatarContent(element, avatar, fallback = '👤', className = 'avatar-image') {
    if (!element) {
        return;
    }

    element.innerHTML = renderAvatarMarkup(avatar, fallback, className);
}

function updateStoredUser(user) {
    localStorage.setItem('userLogged', JSON.stringify(user));
}

async function resizeImageToDataUrl(file, maxSize = 320, quality = 0.85) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = () => {
            const image = new Image();

            image.onload = () => {
                const canvas = document.createElement('canvas');
                const scale = Math.min(maxSize / image.width, maxSize / image.height, 1);
                const width = Math.round(image.width * scale);
                const height = Math.round(image.height * scale);

                canvas.width = width;
                canvas.height = height;

                const context = canvas.getContext('2d');
                context.drawImage(image, 0, 0, width, height);

                resolve(canvas.toDataURL('image/jpeg', quality));
            };

            image.onerror = () => reject(new Error('No se pudo procesar la imagen seleccionada.'));
            image.src = reader.result;
        };

        reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
        reader.readAsDataURL(file);
    });
}

/**
 * Muestra una notificaciÃ³n en pantalla
 */
function showNotification(message, type = 'success') {
    const container = document.getElementById('notificationContainer');
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <span class="notification-icon">${type === 'success' ? '✓' : '✕'}</span>
        <span class="notification-text">${message}</span>
    `;
    container.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'fadeOut 0.3s ease-out forwards';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// ===== LOGIN PAGE FUNCIONALIDAD =====

function toggleForm(event) {
    event.preventDefault();
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (loginForm.classList.contains('active-form')) {
        loginForm.classList.remove('active-form');
        registerForm.classList.add('active-form');
    } else {
        registerForm.classList.remove('active-form');
        loginForm.classList.add('active-form');
    }
}

/**
 * Valida el formato del email
 */
function validateEmail(email) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
}

/**
 * Maneja el login
 */
async function handleLogin(event) {
    event.preventDefault();
    
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    const submitBtn = event.target.querySelector('.btn-submit');
    
    // Validaciones
    if (!validateEmail(email)) {
        showNotification('Por favor introduce un email válido', 'error');
        return;
    }
    
    if (password.length < 6) {
        showNotification('La contraseña debe tener al menos 6 caracteres', 'error');
        return;
    }
    
    // Mostrar animaciÃ³n de carga
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;
    
    try {
        const response = await apiCall('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });

        // Guardar token y datos de usuario
        localStorage.setItem('authToken', response.token);
        localStorage.setItem('userLogged', JSON.stringify(response.user));
        
        showNotification('¡Iniciando sesión...', 'success');
        
        setTimeout(() => {
            window.location.href = 'main.html';
        }, 1500);

    } catch (error) {
        showNotification(error.message, 'error');
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
    }
}

/**
 * Maneja el registro
 */
async function handleRegister(event) {
    event.preventDefault();
    
    const firstName = document.getElementById('registerFirstName').value;
    const lastName = document.getElementById('registerLastName').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const confirmPassword = document.getElementById('registerConfirmPassword').value;
    const submitBtn = event.target.querySelector('.btn-submit');
    
    // Validaciones
    if (!firstName.trim() || !lastName.trim()) {
        showNotification('Por favor completa tu nombre', 'error');
        return;
    }
    
    if (!validateEmail(email)) {
        showNotification('Por favor introduce un email válido', 'error');
        return;
    }
    
    if (password !== confirmPassword) {
        showNotification('Las contraseÃ±as no coinciden', 'error');
        return;
    }
    
    if (password.length < 6) {
        showNotification('La contraseña debe tener al menos 6 caracteres', 'error');
        return;
    }
    
    // Mostrar animaciÃ³n de carga
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;
    
    try {
        const response = await apiCall('/auth/registro', {
            method: 'POST',
            body: JSON.stringify({ firstName, lastName, email, password, confirmPassword })
        });

        // Guardar token y datos de usuario
        localStorage.setItem('authToken', response.token);
        localStorage.setItem('userLogged', JSON.stringify(response.user));
        
        showNotification('¡Registro completado!', 'success');
        
        setTimeout(() => {
            window.location.href = 'main.html';
        }, 1500);

    } catch (error) {
        showNotification(error.message, 'error');
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
    }
}

/**
 * Inicializa los listeners en la pÃ¡gina de login
 */
function initLoginPage() {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
}

// ===== MAIN PAGE FUNCIONALIDAD =====

/**
 * Carga los datos del usuario en la pÃ¡gina principal
 */
function loadUserData() {
    const token = localStorage.getItem('authToken');
    const userData = localStorage.getItem('userLogged');
    
    if (!token || !userData) {
        window.location.href = 'index.html';
        return;
    }
    
    const user = JSON.parse(userData);
    const userName = document.getElementById('userName');
    const profileName = document.getElementById('profileName');
    const headerAvatar = document.getElementById('headerAvatar');
    const sidebarProfileAvatar = document.getElementById('sidebarProfileAvatar');
    const composerAvatar = document.getElementById('composerAvatar');
    
    if (userName) {
        userName.textContent = `${user.firstName} ${user.lastName}`;
    }
    
    if (profileName) {
        profileName.textContent = `${user.firstName} ${user.lastName}`;
    }

    setAvatarContent(headerAvatar, user.avatar, '👤', 'avatar-image');
    setAvatarContent(sidebarProfileAvatar, user.avatar, '👤', 'profile-avatar-image');
    setAvatarContent(composerAvatar, user.avatar, '👤', 'avatar-image');
}

function getStoredUser() {
    const userData = localStorage.getItem('userLogged');
    return userData ? JSON.parse(userData) : null;
}

function getFriendIds(profile) {
    return (profile.friends || []).map(friend =>
        typeof friend === 'object' && friend !== null ? String(friend._id) : String(friend)
    );
}

function renderSuggestedFriends(users, currentProfile) {
    const container = document.getElementById('suggestedFriendsContainer');
    if (!container) {
        return;
    }

    const currentUserId = String(currentProfile._id);
    const friendIds = new Set(getFriendIds(currentProfile));
    const suggestedUsers = users.filter(user =>
        String(user._id) !== currentUserId && !friendIds.has(String(user._id))
    );

    if (suggestedUsers.length === 0) {
        container.innerHTML = '<div class="empty-state">No hay más perfiles sugeridos por ahora.</div>';
        return;
    }

    container.innerHTML = suggestedUsers.map(user => `
        <div class="suggest-user">
            <div class="avatar-large">${renderAvatarMarkup(user.avatar, '👤')}</div>
            <div class="suggest-user-info">
                <p class="suggest-user-name">${escapeHtml(`${user.firstName} ${user.lastName}`.trim())}</p>
                <p class="suggest-user-bio">${escapeHtml(user.bio || 'Nuevo en Sirnergia')}</p>
            </div>
            <button class="btn-secondary add-friend-btn" data-user-id="${user._id}">Agregar</button>
        </div>
    `).join('');

    container.querySelectorAll('.add-friend-btn').forEach(button => {
        button.addEventListener('click', () => handleAddFriend(button.dataset.userId));
    });
}

function renderProfileFriendsList(friends) {
    const container = document.getElementById('profileFriendsList');
    if (!container) {
        return;
    }

    if (!Array.isArray(friends) || friends.length === 0) {
        container.innerHTML = '<div class="empty-state">Todavía no tienes amigos agregados.</div>';
        return;
    }

    container.innerHTML = friends.map(friend => `
        <div class="friend-card">
            <div class="avatar-large">${renderAvatarMarkup(friend.avatar, '👤')}</div>
            <div class="friend-card-info">
                <p class="friend-card-name">${escapeHtml(`${friend.firstName} ${friend.lastName}`.trim())}</p>
                <p class="friend-card-bio">${escapeHtml(friend.bio || 'Este usuario todavía no agregó una biografía.')}</p>
            </div>
        </div>
    `).join('');
}

async function refreshCurrentUserProfile() {
    const user = getStoredUser();
    if (!user || !user._id) {
        return null;
    }

    const profile = await apiCall(`/users/${user._id}`, { method: 'GET' });
    updateStoredUser({
        ...user,
        ...profile
    });

    return profile;
}

async function loadSuggestedFriends() {
    const currentUser = getStoredUser();
    const container = document.getElementById('suggestedFriendsContainer');

    if (!currentUser || !container) {
        return;
    }

    try {
        const [users, currentProfile] = await Promise.all([
            apiCall('/users', { method: 'GET' }),
            refreshCurrentUserProfile()
        ]);

        renderSuggestedFriends(users, currentProfile || currentUser);
        loadUserData();
    } catch (error) {
        console.error('Error al cargar sugerencias de amigos:', error);
        container.innerHTML = '<div class="empty-state">No se pudieron cargar los amigos sugeridos.</div>';
    }
}

async function handleAddFriend(friendId) {
    const currentUser = getStoredUser();
    if (!currentUser || !friendId) {
        window.location.href = 'index.html';
        return;
    }

    try {
        await apiCall(`/users/${friendId}/agregar-amigo`, {
            method: 'POST'
        });

        showNotification('Amigo agregado exitosamente', 'success');
        await loadSuggestedFriends();

        if (document.body.classList.contains('profile-page')) {
            await loadProfilePage();
        }
    } catch (error) {
        showNotification(error.message, 'error');
    }
}

/**
 * Carga los posts desde la base de datos
 */
async function loadPosts() {
    try {
        const response = await apiCall('/posts?page=1&limit=10', {
            method: 'GET'
        });

        const postsContainer = document.getElementById('postsContainer');
        postsContainer.innerHTML = ''; // Limpiar posts anteriores

        response.posts.forEach(post => {
            const timeAgo = getTimeAgo(post.createdAt);
            const postElement = createPostElement(post, timeAgo);
            postsContainer.appendChild(postElement);
        });

    } catch (error) {
        console.error('Error al cargar posts:', error);
        showNotification('Error al cargar los posts', 'error');
    }
}

/**
 * Crea un elemento HTML para un post
 */
function createPostElement(post, timeAgo) {
    const article = document.createElement('article');
    article.className = 'post fade-in';
    article.id = `post-${post._id}`;
    
    const userData = JSON.parse(localStorage.getItem('userLogged'));
    const likes = Array.isArray(post.likes) ? post.likes : [];
    const comments = Array.isArray(post.comments) ? post.comments : [];
    const postUserId = typeof post.userId === 'object' && post.userId !== null ? post.userId._id : post.userId;
    const isLiked = likes.some(like => {
        const likeId = typeof like === 'object' && like !== null ? like._id : like;
        return String(likeId) === String(userData._id);
    });
    const isAuthor = String(postUserId) === String(userData._id);
    
    const authorName = typeof post.author === 'string' ? post.author : `${post.author.firstName || 'Usuario'} ${post.author.lastName || ''}`.trim();
    const authorAvatar = typeof post.author === 'object' && post.author !== null
        ? post.author.avatar
        : (post.userId && typeof post.userId === 'object' ? post.userId.avatar : null);
    
    const photosHTML = post.photos && post.photos.length > 0 ? `
        <div class="post-photos">
            ${post.photos.map(photo => `<img src="${resolveAssetUrl(photo)}" alt="Foto del post" class="post-photo">`).join('')}
        </div>
    ` : '';
    
    const deleteButtonHTML = isAuthor ? `
        <button class="delete-post-btn" data-post-id="${post._id}" title="Eliminar publicación">🗑️</button>
    ` : '';
    
    article.innerHTML = `
        <div class="post-header">
            <div class="post-avatar">${renderAvatarMarkup(authorAvatar, '👤')}</div>
            <div class="post-info">
                <h4>${authorName}</h4>
                <p class="post-time">${timeAgo}</p>
            </div>
            ${deleteButtonHTML}
        </div>
        <p class="post-content">${escapeHtml(post.content)}</p>
        ${photosHTML}
        <div class="post-actions">
            <button class="action-btn like-btn" data-post-id="${post._id}" data-liked="${isLiked}">
                👍 Me gusta (${likes.length})
            </button>
            <button class="action-btn comment-btn" data-post-id="${post._id}">
                💬 Comentar
            </button>
            <button class="action-btn share-btn">↗️ Compartir</button>
        </div>
        <div class="like-summary">${renderLikeSummary(likes, userData._id)}</div>
        <div class="post-comments hidden">
            <div class="comments-header">
                <h5>Comentarios (${comments.length})</h5>
            </div>
            <div class="comment-list">
                ${renderComments(comments, userData._id)}
            </div>
            <div class="comment-form">
                <input type="text" class="comment-input" placeholder="Escribe un comentario..." />
                <button class="btn-comment-submit" data-post-id="${post._id}">Enviar</button>
            </div>
        </div>
    `;
    
    addPostEventListeners(article, post._id);
    return article;
}

function renderLikeSummary(likes, currentUserId) {
    if (!likes || likes.length === 0) {
        return '';
    }

    const names = likes.map(like => {
        if (typeof like === 'object' && like !== null) {
            return `${like.firstName || 'Usuario'} ${like.lastName || ''}`.trim();
        }

        return 'Usuario';
    });
    if (likes.length === 1) {
        return `Le gusta a ${names[0]}`;
    }

    return `Les gusta a ${names.join(', ')}`;
}

function renderComments(comments, currentUserId) {
    if (!comments || comments.length === 0) {
        return '<p class="no-comments">Sé el primero en comentar.</p>';
    }

    return comments.map(comment => {
        const authorName = comment.author ? `${comment.author.firstName || 'Usuario'} ${comment.author.lastName || ''}`.trim() : 'Usuario desconocido';
        const authorId = comment.author && typeof comment.author === 'object' ? comment.author._id : comment.author;
        const isCommentAuthor = String(authorId) === String(currentUserId);
        const deleteBtn = isCommentAuthor ? `
            <button class="delete-comment-btn" data-comment-id="${comment._id}" title="Eliminar comentario" style="background: none; border: none; cursor: pointer; color: #f02849; margin-left: 8px;">🗑️</button>
        ` : '';
        
        return `
            <div class="comment-item" data-comment-id="${comment._id}">
                <div class="comment-header">
                    <span class="comment-author">${authorName}</span>
                    ${deleteBtn}
                </div>
                <p class="comment-text">${escapeHtml(comment.content)}</p>
            </div>
        `;
    }).join('');
}

async function handleComment(postId, commentInput, commentList) {
    if (!commentInput) return;

    const content = commentInput.value.trim();
    if (!content) {
        showNotification('Escribe un comentario antes de enviar', 'error');
        return;
    }

    try {
        const response = await apiCall(`/posts/${postId}/comentar`, {
            method: 'POST',
            body: JSON.stringify({ content })
        });

        const post = response.post;
        const userData = JSON.parse(localStorage.getItem('userLogged'));
        commentInput.value = '';
        if (commentList) {
            commentList.innerHTML = renderComments(post.comments, userData._id);
            
            // Re-agregar event listeners a los nuevos botones de eliminar
            const postElement = document.getElementById(`post-${postId}`);
            if (postElement) {
                const deleteButtons = postElement.querySelectorAll('.delete-comment-btn');
                deleteButtons.forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        e.preventDefault();
                        const cId = btn.getAttribute('data-comment-id');
                        const cElement = postElement.querySelector(`[data-comment-id="${cId}"]`);
                        handleDeleteComment(postId, cId, cElement);
                    });
                });
            }
        }

        const commentHeader = commentList ? commentList.closest('.post-comments').querySelector('.comments-header h5') : null;
        if (commentHeader) {
            commentHeader.textContent = `Comentarios (${post.comments.length})`;
        }

        showNotification('Comentario agregado', 'success');
    } catch (error) {
        showNotification(error.message, 'error');
    }
}

/**
 * Obtiene el tiempo transcurrido en formato legible
 */
function getTimeAgo(date) {
    const now = new Date();
    const postDate = new Date(date);
    const diffMs = now - postDate;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Hace unos segundos';
    if (diffMins < 60) return `Hace ${diffMins} minuto${diffMins > 1 ? 's' : ''}`;
    if (diffHours < 24) return `Hace ${diffHours} hora${diffHours > 1 ? 's' : ''}`;
    if (diffDays < 7) return `Hace ${diffDays} día${diffDays > 1 ? 's' : ''}`;
    
    return postDate.toLocaleDateString('es-ES');
}

/**
 * Maneja la eliminaciÃ³n de un post
 */
async function handleDeletePost(postId) {
    if (!confirm('¿Estás seguro de que deseas eliminar esta publicación?')) {
        return;
    }
    
    try {
        await apiCall(`/posts/${postId}`, {
            method: 'DELETE'
        });
        
        const postElement = document.getElementById(`post-${postId}`);
        if (postElement) {
            postElement.style.animation = 'fadeOut 0.3s ease-out forwards';
            setTimeout(() => {
                postElement.remove();
                showNotification('Publicación eliminada', 'success');
            }, 300);
        }
    } catch (error) {
        showNotification(error.message, 'error');
    }
}

/**
 * Maneja la eliminaciÃ³n de un comentario
 */
async function handleDeleteComment(postId, commentId, commentElement) {
    if (!confirm('¿Estás seguro de que deseas eliminar este comentario?')) {
        return;
    }
    
    try {
        const response = await apiCall(`/posts/${postId}/comentarios/${commentId}`, {
            method: 'DELETE'
        });
        
        const postElement = document.getElementById(`post-${postId}`);
        if (postElement) {
            // Actualizar los comentarios
            const commentList = postElement.querySelector('.comment-list');
            if (commentList) {
                commentList.innerHTML = renderComments(response.post.comments, JSON.parse(localStorage.getItem('userLogged'))._id);
                
                // Re-agregar event listeners a los nuevos botones de eliminar
                const deleteButtons = postElement.querySelectorAll('.delete-comment-btn');
                deleteButtons.forEach(btn => {
                    btn.addEventListener('click', (e) => {
                        e.preventDefault();
                        const cId = btn.getAttribute('data-comment-id');
                        const cElement = postElement.querySelector(`[data-comment-id="${cId}"]`);
                        handleDeleteComment(postId, cId, cElement);
                    });
                });
            }
            
            // Actualizar contador de comentarios
            const commentsHeader = postElement.querySelector('.comments-header h5');
            if (commentsHeader) {
                commentsHeader.textContent = `Comentarios (${response.post.comments.length})`;
            }
            
            showNotification('Comentario eliminado', 'success');
        }
    } catch (error) {
        showNotification(error.message, 'error');
    }
}

/**
 * Agrega event listeners a los botones de acciones del post
 */
function addPostEventListeners(post, postId) {
    const likeBtn = post.querySelector('.like-btn');
    const commentBtn = post.querySelector('.comment-btn');
    const shareBtn = post.querySelector('.share-btn');
    const deletePostBtn = post.querySelector('.delete-post-btn');
    const commentSubmitBtn = post.querySelector('.btn-comment-submit');
    const commentInput = post.querySelector('.comment-input');
    const commentList = post.querySelector('.comment-list');

    if (likeBtn) {
        likeBtn.addEventListener('click', () => handleLike(likeBtn));
    }

    if (commentBtn) {
        commentBtn.addEventListener('click', () => {
            const commentsSection = post.querySelector('.post-comments');
            commentsSection.classList.toggle('hidden');
            if (commentInput && !commentsSection.classList.contains('hidden')) {
                commentInput.focus();
            }
        });
    }

    if (commentSubmitBtn) {
        commentSubmitBtn.addEventListener('click', () => {
            const pId = commentSubmitBtn.getAttribute('data-post-id');
            handleComment(pId, commentInput, commentList);
        });
    }

    if (commentInput) {
        commentInput.addEventListener('keydown', (event) => {
            if (event.key === 'Enter') {
                event.preventDefault();
                const pId = commentSubmitBtn.getAttribute('data-post-id');
                handleComment(pId, commentInput, commentList);
            }
        });
    }

    if (shareBtn) {
        shareBtn.addEventListener('click', () => {
            showNotification('Publicación compartida', 'success');
        });
    }
    
    if (deletePostBtn) {
        deletePostBtn.addEventListener('click', (e) => {
            e.preventDefault();
            handleDeletePost(postId);
        });
    }
    
    // Agregar listeners a botones de eliminar comentarios
    const deleteCommentButtons = post.querySelectorAll('.delete-comment-btn');
    deleteCommentButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            const commentId = btn.getAttribute('data-comment-id');
            const commentElement = post.querySelector(`[data-comment-id="${commentId}"]`);
            handleDeleteComment(postId, commentId, commentElement);
        });
    });
}

/**
 * Maneja el like de un post
 */
async function handleLike(btn) {
    const postId = btn.getAttribute('data-post-id');
    
    try {
        const response = await apiCall(`/posts/${postId}/like`, {
            method: 'POST'
        });

        const post = response.post;
        const userData = JSON.parse(localStorage.getItem('userLogged'));
        const isLiked = post.likes.some(like => {
            const likeId = typeof like === 'object' && like !== null ? like._id : like;
            return String(likeId) === String(userData._id);
        });
        
        btn.setAttribute('data-liked', isLiked);
        btn.textContent = `👍 Me gusta (${post.likes.length})`;

        const postElement = document.getElementById(`post-${post._id}`);
        if (postElement) {
            const likeSummary = postElement.querySelector('.like-summary');
            if (likeSummary) {
                likeSummary.innerHTML = renderLikeSummary(post.likes, userData._id);
            }
        }
        
        if (isLiked) {
            btn.style.color = '#f02849';
            btn.style.fontWeight = 'bold';
        } else {
            btn.style.color = 'var(--text-secondary)';
            btn.style.fontWeight = 'normal';
        }

    } catch (error) {
        showNotification(error.message, 'error');
    }
}

/**
 * Maneja la publicaciÃ³n de un post con fotos
 */
async function handlePublishPost() {
    const postInput = document.getElementById('postInput');
    const fileInput = document.getElementById('fileInput');
    const content = postInput.value.trim();
    
    if (!content && (!fileInput.files || fileInput.files.length === 0)) {
        showNotification('Por favor escribe algo o selecciona una foto', 'error');
        return;
    }
    
    try {
        // Crear FormData para enviar archivos
        const formData = new FormData();
        formData.append('content', content || 'Foto compartida');
        
        // Agregar fotos al FormData
        if (fileInput.files) {
            for (let i = 0; i < fileInput.files.length; i++) {
                formData.append('photos', fileInput.files[i]);
            }
        }
        
        const token = localStorage.getItem('authToken');
        const response = await fetch(`${API_BASE_URL}/posts`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });
        
        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: 'Error al publicar' }));
            throw new Error(error.error || 'Error al publicar');
        }
        
        const result = await response.json();

        postInput.value = '';
        fileInput.value = '';
        const photoPreview = document.getElementById('photoPreview');
        photoPreview.innerHTML = '';
        photoPreview.classList.add('hidden');
        
        showNotification('¡Publicación compartida!', 'success');
        
        // Agregar el nuevo post al principio del feed
        const postsContainer = document.getElementById('postsContainer');
        const timeAgo = getTimeAgo(result.post.createdAt);
        const postElement = createPostElement(result.post, timeAgo);
        postsContainer.insertBefore(postElement, postsContainer.firstChild);

    } catch (error) {
        showNotification(error.message, 'error');
    }
}

/**
 * Maneja el cierre de sesiÃ³n
 */
function handleLogout() {
    try {
        localStorage.removeItem('authToken');
        localStorage.removeItem('userLogged');
        showNotification('Sesión cerrada', 'success');
        
        setTimeout(() => {
            window.location.href = 'index.html';
        }, 1000);
    } catch (error) {
        console.error('Error al cerrar sesiÃ³n:', error);
    }
}

/**
 * Escapa caracteres HTML para evitar XSS
 */
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

/**
 * Maneja la selecciÃ³n de fotos
 */
function handlePhotoSelection() {
    const fileInput = document.getElementById('fileInput');
    const photoPreview = document.getElementById('photoPreview');
    
    if (fileInput.files.length === 0) {
        photoPreview.innerHTML = '';
        photoPreview.classList.add('hidden');
        return;
    }
    
    photoPreview.innerHTML = '';
    photoPreview.classList.remove('hidden');
    
    Array.from(fileInput.files).forEach((file, index) => {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            const container = document.createElement('div');
            container.className = 'photo-preview-item';
            
            const img = document.createElement('img');
            img.src = e.target.result;
            
            const removeBtn = document.createElement('button');
            removeBtn.className = 'remove-photo-btn';
            removeBtn.innerHTML = '✕';
            removeBtn.type = 'button';
            removeBtn.addEventListener('click', (event) => {
                event.preventDefault();
                // Crear un nuevo DataTransfer para modificar los archivos
                const dataTransfer = new DataTransfer();
                const files = Array.from(fileInput.files);
                files.forEach((f, i) => {
                    if (i !== index) {
                        dataTransfer.items.add(f);
                    }
                });
                fileInput.files = dataTransfer.files;
                handlePhotoSelection(); // Actualizar preview
            });
            
            container.appendChild(img);
            container.appendChild(removeBtn);
            photoPreview.appendChild(container);
        };
        
        reader.readAsDataURL(file);
    });
}

/**
 * Inicializa los listeners en la pÃ¡gina principal
 */
function initMainPage() {
    const logoutBtn = document.getElementById('logoutBtn');
    const publishBtn = document.getElementById('publishBtn');
    const postInput = document.getElementById('postInput');
    const photoBtn = document.getElementById('photoBtn');
    const fileInput = document.getElementById('fileInput');
    
    loadUserData();
    loadPosts();
    loadSuggestedFriends();
    
    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }
    
    if (publishBtn) {
        publishBtn.addEventListener('click', handlePublishPost);
    }
    
    if (postInput) {
        postInput.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                handlePublishPost();
            }
        });
    }
    
    if (photoBtn) {
        photoBtn.addEventListener('click', (e) => {
            e.preventDefault();
            fileInput.click();
        });
    }
    
    if (fileInput) {
        fileInput.addEventListener('change', handlePhotoSelection);
    }
}

async function loadProfilePage() {
    const user = getStoredUser();
    if (!user) {
        window.location.href = 'index.html';
        return;
    }
    const userId = user._id;

    try {
        const [profile, posts] = await Promise.all([
            apiCall(`/users/${userId}`, { method: 'GET' }),
            apiCall(`/posts/usuario/${userId}`, { method: 'GET' })
        ]);

        const avatarEl = document.getElementById('userProfileAvatar');
        const nameEl = document.getElementById('userProfileName');
        const emailEl = document.getElementById('userProfileEmail');
        const bioEl = document.getElementById('userProfileBio');
        const joinedEl = document.getElementById('userProfileJoined');
        const postsCountEl = document.getElementById('userProfilePostsCount');
        const friendsCountEl = document.getElementById('userProfileFriendsCount');
        const postsContainer = document.getElementById('profilePostsContainer');
        const firstNameInput = document.getElementById('editFirstName');
        const lastNameInput = document.getElementById('editLastName');
        const bioInput = document.getElementById('editBio');

        if (avatarEl) avatarEl.innerHTML = renderAvatarMarkup(profile.avatar, '👤', 'profile-avatar-image');
        if (nameEl) nameEl.textContent = `${profile.firstName} ${profile.lastName}`;
        if (emailEl) emailEl.textContent = profile.email;
        if (bioEl) bioEl.textContent = profile.bio || 'Sin biografía aún.';
        if (joinedEl) joinedEl.textContent = new Date(profile.createdAt).toLocaleDateString('es-ES');
        if (postsCountEl) postsCountEl.textContent = posts.length;
        if (friendsCountEl) friendsCountEl.textContent = (profile.friends || []).length;
        if (firstNameInput) firstNameInput.value = profile.firstName || '';
        if (lastNameInput) lastNameInput.value = profile.lastName || '';
        if (bioInput) bioInput.value = profile.bio || '';
        renderProfileFriendsList(profile.friends || []);

        updateStoredUser({
            ...user,
            ...profile
        });
        loadUserData();

        if (postsContainer) {
            postsContainer.innerHTML = '';
            if (posts.length === 0) {
                postsContainer.innerHTML = '<p class="no-comments">Aún no has publicado nada.</p>';
            } else {
                posts.forEach(post => {
                    const timeAgo = getTimeAgo(post.createdAt);
                    const postElement = createPostElement(post, timeAgo);
                    postsContainer.appendChild(postElement);
                });
            }
        }
    } catch (error) {
        console.error('Error al cargar perfil:', error);
        showNotification('No se pudo cargar el perfil', 'error');
    }
}

async function handleProfileAvatarChange(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) {
        return;
    }

    const userData = localStorage.getItem('userLogged');
    if (!userData) {
        window.location.href = 'index.html';
        return;
    }

    const user = JSON.parse(userData);

    try {
        const optimizedAvatar = await resizeImageToDataUrl(file);
        const avatarEl = document.getElementById('userProfileAvatar');
        setAvatarContent(avatarEl, optimizedAvatar, '👤', 'profile-avatar-image');

        const response = await apiCall(`/users/${user._id}`, {
            method: 'PUT',
            body: JSON.stringify({ avatar: optimizedAvatar })
        });

        const updatedUser = response.user;
        updateStoredUser(updatedUser);
        showNotification('Foto de perfil actualizada', 'success');
        await loadProfilePage();
        loadUserData();
    } catch (error) {
        showNotification(error.message, 'error');
    } finally {
        event.target.value = '';
    }
}

async function handleProfileSave(event) {
    event.preventDefault();

    const userData = localStorage.getItem('userLogged');
    if (!userData) {
        window.location.href = 'index.html';
        return;
    }

    const user = JSON.parse(userData);
    const firstNameInput = document.getElementById('editFirstName');
    const lastNameInput = document.getElementById('editLastName');
    const bioInput = document.getElementById('editBio');
    const saveProfileBtn = document.getElementById('saveProfileBtn');
    const firstName = firstNameInput ? firstNameInput.value.trim() : '';
    const lastName = lastNameInput ? lastNameInput.value.trim() : '';
    const bio = bioInput ? bioInput.value.trim() : '';

    if (!firstName || !lastName) {
        showNotification('Completa tu nombre y apellido.', 'error');
        return;
    }

    if (saveProfileBtn) {
        saveProfileBtn.classList.add('loading');
        saveProfileBtn.disabled = true;
    }

    try {
        const response = await apiCall(`/users/${user._id}`, {
            method: 'PUT',
            body: JSON.stringify({ firstName, lastName, bio })
        });

        updateStoredUser(response.user);
        showNotification('Perfil actualizado', 'success');
        await loadProfilePage();
    } catch (error) {
        showNotification(error.message, 'error');
    } finally {
        if (saveProfileBtn) {
            saveProfileBtn.classList.remove('loading');
            saveProfileBtn.disabled = false;
        }
    }
}

function initProfilePage() {
    const logoutBtn = document.getElementById('logoutBtn');
    const changeAvatarBtn = document.getElementById('changeAvatarBtn');
    const avatarInput = document.getElementById('avatarInput');
    const profileForm = document.getElementById('profileForm');

    loadUserData();
    loadProfilePage();

    if (logoutBtn) {
        logoutBtn.addEventListener('click', handleLogout);
    }

    if (changeAvatarBtn && avatarInput) {
        changeAvatarBtn.addEventListener('click', () => {
            avatarInput.click();
        });

        avatarInput.addEventListener('change', handleProfileAvatarChange);
    }

    if (profileForm) {
        profileForm.addEventListener('submit', handleProfileSave);
    }
}

// ===== INICIALIZACIÃ“N GENERAL =====

document.addEventListener('DOMContentLoaded', () => {
    // Comprobar quÃ© pÃ¡gina estamos cargando
    const isMainPage = document.body.classList.contains('main-page');
    const isProfilePage = document.body.classList.contains('profile-page');
    
    if (isMainPage) {
        initMainPage();
    } else if (isProfilePage) {
        initProfilePage();
    } else {
        initLoginPage();
    }
});

// Agregar animaciÃ³n de fade out a las notificaciones
const style = document.createElement('style');
style.textContent = `
    @keyframes fadeOut {
        from {
            opacity: 1;
            transform: translateX(0);
        }
        to {
            opacity: 0;
            transform: translateX(400px);
        }
    }
`;
document.head.appendChild(style);

