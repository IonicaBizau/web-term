(function ($) {

    blm("Do you really want to leave? You will lose this terminal session.");

    var COLOR_NAMES = [
        "black", "red", "green", "yellow", "blue", "magenta", "cyan", "white"
      , "brightBlack", "brightRed", "brightGreen", "brightYellow"
      , "brightBlue", "brightMagenta", "brightCyan", "brightWhite"
    ];

    /**
     * Converts the web-term color settings into a xterm.js theme.
     */
    function getTheme (colors) {
        colors = colors || {};
        var theme = {
            background: colors.background || "#000000"
          , foreground: colors.foreground || "#f0f0f0"
        };
        theme.cursor = theme.foreground;
        (colors.palette || []).slice(0, 16).forEach(function (color, i) {
            theme[COLOR_NAMES[i]] = color;
        });
        return theme;
    }

    // Web Term plugin
    $.fn.webTerm = function () {
        var $self = this;
        var socket = null;
        var term = null;
        var fitAddon = null;

        function fit () {
            if (!fitAddon) { return; }
            try {
                fitAddon.fit();
            } catch (e) {}
        }

        var _resizeTimer = null;
        $(window).on("resize", function () {
            clearTimeout(_resizeTimer);
            _resizeTimer = setTimeout(fit, 100);
        });

        function applySettings (settings) {
            settings = settings || {};
            var general = settings.general || {};
            if (general.font_size) {
                term.options.fontSize = parseInt(general.font_size, 10) || term.options.fontSize;
            }
            term.options.drawBoldTextInBrightColors = !!general.boldAsBright;
            if (settings.colors) {
                term.options.theme = getTheme(settings.colors);
                $self.css("background", term.options.theme.background);
            }
            fit();
        }

        function openTerm (options) {
            socket = io.connect({
                query: location.search.substring(1)
            });

            $self.addClass("webTerm-window");

            term = new Terminal({
                cursorBlink: true
              , fontFamily: "Monaco, Menlo, \"DejaVu Sans Mono\", monospace"
              , theme: getTheme(options.colors)
            });

            fitAddon = new FitAddon.FitAddon();
            term.loadAddon(fitAddon);
            term.open($self.get(0));
            applySettings(options);

            // Keep the pty size in sync with the terminal size
            term.onResize(function (size) {
                socket.emit("resize", size.cols, size.rows);
            });

            // Keyboard input (including mobile/IME input) -> server
            term.onData(function (data) {
                socket.emit("dataToServer", data);
            });

            // Focus the terminal on tap/click so that mobile
            // browsers show the virtual keyboard
            $self.on("mousedown touchend", function () {
                term.focus();
            });

            // Create the terminal
            socket.emit("create", term.cols, term.rows, function (err) {
                if (err) { return; }
                fit();
                socket.emit("resize", term.cols, term.rows);
            });

            // Listen for data
            socket.on("data", function (data) {
                term.write(data);
            });

            // Listen for kill event
            socket.on("kill", function () {
                window.close();
            });

            socket.on("terminalSettings", function (err, settings) {
                if (err) { return; }
                applySettings(settings);
            });

            term.focus();
        }

        // Open the terminal
        $.getJSON("/api/settings/get" + location.search, function (options) {
            openTerm(options);
        });
    };
})($);

$(document).ready(function() {
    $(".container").webTerm();
});
