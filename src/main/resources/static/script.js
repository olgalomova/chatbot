const subscriptionsPanel = document.getElementById("subscriptions");
const chatBox = document.getElementById("chat-box");
const chatInput = document.getElementById("chat-input");
const sendButton = document.getElementById("send-button");
const closeChatButton = document.getElementById("close-chat");

let currentChatId = null;
let stompClient = null;
let pollingInterval;

// Fetch subscriptions from the server
async function fetchSubscriptions() {
    const response = await fetch("http://localhost:8080/support/all-subs");
    const subscriptions = await response.json();
    updateSubscriptions(subscriptions);
}

// Update subscriptions in the left panel
function updateSubscriptions(subscriptions) {
    subscriptionsPanel.innerHTML = "<h3>Active Subscriptions</h3>";

    for (const [sessionId, chatId] of Object.entries(subscriptions)) {
        const subscriptionDiv = document.createElement("div");
        subscriptionDiv.classList.add("subscription");

        const info = document.createElement("span");
        info.textContent = `Session: ${sessionId}, ChatID: ${chatId}`;

        const connectButton = document.createElement("button");
        connectButton.textContent = "Connect";
        connectButton.onclick = () => connectToChat(chatId);
        connectButton.disabled = currentChatId !== null;

        subscriptionDiv.appendChild(info);
        subscriptionDiv.appendChild(connectButton);
        subscriptionsPanel.appendChild(subscriptionDiv);
    }

    // Close chat if the current chatId is no longer in the subscriptions
    if (currentChatId && !Object.values(subscriptions).includes(currentChatId)) {
        closeChat();
    }
}

// Connect to a specific chat
function connectToChat(chatId) {
    currentChatId = chatId;

    // Disable other buttons
    const buttons = subscriptionsPanel.querySelectorAll("button");
    buttons.forEach(button => (button.disabled = true));

    // Initialize WebSocket connection
    const socket = new SockJS("http://localhost:8080/chat");
    stompClient = Stomp.over(socket);

    stompClient.connect({}, () => {
        stompClient.subscribe(`/queue/client/${chatId}`, message => {
            displayMessage(message.body, "client");
        });

        // Notify client that support has joined
        stompClient.send(`/app/sendSupport/${chatId}`, {}, "Support has joined the chat.");

        // Enable chat input
        chatInput.disabled = false;
        sendButton.disabled = false;
        closeChatButton.disabled = false;
    });
}

// Display a message in the chat box
function displayMessage(message, sender) {
    const messageDiv = document.createElement("div");
    messageDiv.classList.add("message", sender);

    const author = document.createElement("div");
    author.classList.add("author");
    author.textContent = sender === "client" ? "Client" : "Support";

    const text = document.createElement("div");
    text.classList.add("text");
    text.textContent = message;

    messageDiv.appendChild(author);
    messageDiv.appendChild(text);
    chatBox.appendChild(messageDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}

// Send a message to the client
sendButton.addEventListener("click", () => {
    const message = chatInput.value.trim();
    if (message && stompClient) {
        stompClient.send(`/app/sendSupport/${currentChatId}`, {}, message);
        displayMessage(message, "support");
        chatInput.value = "";
    }
});

closeChatButton.addEventListener("click", closeChat)

// Close the chat
function closeChat() {
    if (stompClient) {
        stompClient.disconnect();
        stompClient = null;
    }

    // Reset UI
    currentChatId = null;
    chatInput.disabled = true;
    sendButton.disabled = true;
    closeChatButton.disabled = true;
    chatBox.innerHTML = "";

    // Re-enable buttons
    const buttons = subscriptionsPanel.querySelectorAll("button");
    buttons.forEach(button => (button.disabled = false));
}

// Poll subscriptions every 5 seconds
pollingInterval = setInterval(fetchSubscriptions, 5000);

// Fetch subscriptions on page load
fetchSubscriptions();