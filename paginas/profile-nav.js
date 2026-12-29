(() => {
  const profileLinks = document.querySelectorAll('.nav-perfil');
  const authClient = window.catolicWebSupabase;
  if (!profileLinks.length || !authClient) return;

  function renderFallback(link) {
    const icon = document.createElement('i');
    icon.className = 'fa-solid fa-user';
    icon.setAttribute('aria-hidden', 'true');
    link.replaceChildren(icon);
  }

  function renderAvatar(user) {
    const metadata = user?.user_metadata || {};
    const avatarUrl = metadata.avatar_data_url || metadata.avatar_url || metadata.picture || '';

    profileLinks.forEach(link => {
      if (avatarUrl) {
        const image = document.createElement('img');
        image.alt = '';
        image.setAttribute('aria-hidden', 'true');
        image.style.width = '100%';
        image.style.height = '100%';
        image.style.borderRadius = '50%';
        image.style.objectFit = 'cover';
        image.style.display = 'block';
        image.addEventListener('error', () => {
          if (link.contains(image)) renderFallback(link);
        }, { once: true });
        link.replaceChildren(image);
        image.src = avatarUrl;
        return;
      }

      renderFallback(link);
    });
  }

  authClient.auth.onAuthStateChange((_event, session) => {
    renderAvatar(session?.user);
  });
})();
