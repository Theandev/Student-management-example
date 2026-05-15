import express from "express";
import session from "express-session";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcrypt";
import fs from "fs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const port = 3000;

const DATA_FILE = path.join(__dirname, "users.json");

const loadUsers = () => {
  if (!fs.existsSync(DATA_FILE)) return [];
  try {
    const data = fs.readFileSync(DATA_FILE, "utf8");
    return JSON.parse(data || "[]");
  } catch (err) {
    return [];
  }
};

const saveUsers = (data) => {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
};

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use(
  session({
    secret: "gymboree-secure-key",
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24 * 365,
      httpOnly: true,
    },
  }),
);

app.get("/", (req, res) => {
  if (req.session.user) return res.redirect("/dashboard");
  res.render("index", { error: null });
});

app.get("/register", (req, res) => {
  res.render("register", { error: null });
});

app.post("/register", async (req, res) => {
  const { name, email, password, confirmPassword } = req.body;
  const users = loadUsers();

  if (!name || !email || !password) {
    return res.render("register", { error: "Please fill in all fields." });
  }

  if (users.find((u) => u.email === email)) {
    return res.render("register", {
      error: "This email is already registered.",
    });
  }
  if (password !== confirmPassword) {
    return res.render("register", { error: "Passwords do not match." });
  }
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const stuId = String(users.length + 1).padStart(3, "0");
    const newUser = {
      stuId,
      name,
      email,
      password: hashedPassword,
      status: "active",
      gpa: "3.85",
    };

    users.push(newUser);
    saveUsers(users);
    res.redirect("/");
  } catch (e) {
    res.render("register", { error: "Registration failed. Try again." });
  }
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.render("index", {
      error: "Please enter both email and password.",
    });
  }

  const users = loadUsers();
  const user = users.find((u) => u.email === email);

  if (!user) {
    return res.render("index", {
      error: "Email not found. Please register first.",
    });
  }

  try {
    const isMatch = await bcrypt.compare(password, user.password);

    if (isMatch) {
      req.session.user = {
        stuId: user.stuId,
        name: user.name,
        email: user.email,
        status: user.status,
        gpa: user.gpa,
      };

      return req.session.save(() => res.redirect("/dashboard"));
    } else {
      return res.render("index", {
        error: "Incorrect password. Please try again.",
      });
    }
  } catch (error) {
    res.render("index", { error: "An error occurred during login." });
  }
});

app.get("/dashboard", (req, res) => {
  if (!req.session.user) return res.redirect("/");

  const dayDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  res.render("dashboard", {
    user: req.session.user,
    dayDate: dayDate,
    loggedUsers: loadUsers(),
  });
});

app.post("/update-setting", (req, res) => {
  const { username, email } = req.body;

  if (username && email) {
    userData.username = username;
    userData.email = email;
    res.redirect("/settings?success=true");
  } else {
    res.status(400).send("Please provide both name and email.");
  }
});

app.get("/logout", (req, res) => {
  req.session.destroy((err) => {
    res.clearCookie("connect.sid");
    res.redirect("/");
  });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
