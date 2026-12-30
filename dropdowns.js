(() => {
    const mobileButton = document.getElementById('mobile_btn');
    const mobileMenu = document.getElementById('mobile_menu');

    if (mobileButton && mobileMenu && mobileButton.dataset.mobileMenuBound !== 'true') {
        mobileButton.dataset.mobileMenuBound = 'true';
        mobileButton.setAttribute('aria-expanded', 'false');
        mobileMenu.style.display = 'none';

        mobileButton.addEventListener('click', () => {
            const isOpen = mobileButton.getAttribute('aria-expanded') !== 'true';
            mobileButton.setAttribute('aria-expanded', String(isOpen));
            mobileButton.setAttribute('aria-label', isOpen ? 'Fechar menu' : 'Abrir menu');
            mobileMenu.classList.toggle('active', isOpen);
            mobileMenu.style.display = isOpen ? 'flex' : 'none';
        });
    }

    const dropdownLinks = document.querySelectorAll('.nav-item.has-dropdown > .nav-link');

    function updateToggle(item, open) {
        const navLink = item.querySelector(':scope > .nav-link');
        if (!navLink) return;

        navLink.querySelectorAll('button').forEach(button => {
            button.type = 'button';
            button.setAttribute('aria-expanded', String(open));
        });

        const icon = navLink.querySelector('.dropdown-btn i');
        if (icon) {
            icon.classList.toggle('fa-caret-up', open);
            icon.classList.toggle('fa-caret-down', !open);
        }
    }

    function setMenuOpen(menu, open) {
        const item = menu.parentElement;
        if (!item) return;

        menu.style.display = open ? 'block' : 'none';
        item.classList.toggle('is-open', open);
        updateToggle(item, open);

        if (!open) {
            menu.querySelectorAll('.nav-item.has-dropdown > .dropdown-menu').forEach(childMenu => {
                const childItem = childMenu.parentElement;
                childMenu.style.display = 'none';
                childItem.classList.remove('is-open');
                updateToggle(childItem, false);
            });
        }
    }

    dropdownLinks.forEach(navLink => {
        const item = navLink.parentElement;
        const menu = navLink.nextElementSibling;
        if (!item || !menu?.classList.contains('dropdown-menu')) return;

        menu.style.display = 'none';
        updateToggle(item, false);

        navLink.addEventListener('click', event => {
            if (!event.target.closest('button')) return;

            event.preventDefault();
            const isOpen = item.classList.contains('is-open');
            const parentList = item.parentElement;

            parentList.querySelectorAll(':scope > li.has-dropdown > .dropdown-menu').forEach(siblingMenu => {
                if (siblingMenu !== menu) setMenuOpen(siblingMenu, false);
            });

            setMenuOpen(menu, !isOpen);
        });
    });

    document.addEventListener('click', event => {
        if (event.target.closest('.has-dropdown')) return;

        document.querySelectorAll('.nav-item.is-open > .dropdown-menu').forEach(menu => {
            setMenuOpen(menu, false);
        });
    });

    document.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;

        document.querySelectorAll('.nav-item.is-open > .dropdown-menu').forEach(menu => {
            setMenuOpen(menu, false);
        });
    });
})();
