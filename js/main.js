function toggleMenu() {
    const sidebar = document.getElementById("mySidebar");
    const mainContent = document.getElementById("main-content");

    if (sidebar.style.width === "250px") {
        // Fecha o menu
        sidebar.style.width = "0";
        mainContent.style.marginLeft = "0";
    } else {
        // Abre o menu
        sidebar.style.width = "250px";
        mainContent.style.marginLeft = "250px";
    }
}