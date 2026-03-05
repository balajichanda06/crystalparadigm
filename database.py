import sqlite3
import json
import os
from pathlib import Path
from datetime import datetime

DB_PATH = Path("crystalparadigm.db")

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    cursor = conn.cursor()
    
    # Users table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE,
        password TEXT,
        name TEXT,
        institution TEXT,
        created_at TEXT,
        token TEXT
    )
    """)
    
    # Jobs table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        model_name TEXT,
        model_label TEXT,
        params TEXT,
        created_at TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id)
    )
    """)
    
    # Materials table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS materials (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        job_id TEXT,
        name TEXT,
        formula TEXT,
        crystal_system TEXT,
        space_group_symbol TEXT,
        space_group_number INTEGER,
        elemental_fraction TEXT,
        avg_electronegativity REAL,
        valence_electrons INTEGER,
        cif_data TEXT,
        full_data TEXT,
        FOREIGN KEY (job_id) REFERENCES jobs(id)
    )
    """)
    
    conn.commit()
    conn.close()

def migrate_from_json(json_path):
    if not os.path.exists(json_path):
        return
    
    with open(json_path, "r") as f:
        users_data = json.load(f)
    
    conn = get_db()
    cursor = conn.cursor()
    
    for user_id, user_info in users_data.items():
        # Insert user
        cursor.execute("""
        INSERT OR IGNORE INTO users (id, email, password, name, institution, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """, (
            user_id, 
            user_info["email"], 
            user_info["password"], 
            user_info["name"], 
            user_info.get("institution", ""),
            user_info.get("created_at", datetime.now().isoformat())
        ))
        
        # Insert history jobs
        for job in user_info.get("history", []):
            job_id = job.get("job_id", job.get("created_at", datetime.now().isoformat()))
            cursor.execute("""
            INSERT OR IGNORE INTO jobs (id, user_id, model_name, model_label, params, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """, (
                job_id,
                user_id,
                job.get("model_name", ""),
                job.get("model_label", ""),
                json.dumps(job.get("params", {})),
                job.get("created_at", datetime.now().isoformat())
            ))
            
            # Note: We can't easily back-populate materials from JSON history 
            # as it was previously empty or just chips. New jobs will be full.
            
    conn.commit()
    conn.close()

def get_user_by_email(email):
    conn = get_db()
    user = conn.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    conn.close()
    return dict(user) if user else None

def get_user_by_id(user_id):
    conn = get_db()
    user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    conn.close()
    return dict(user) if user else None

def create_user(user_id, email, password, name, institution):
    conn = get_db()
    conn.execute("""
    INSERT INTO users (id, email, password, name, institution, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    """, (user_id, email, password, name, institution, datetime.now().isoformat()))
    conn.commit()
    conn.close()

def save_job(job_id, user_id, model_name, model_label, params):
    conn = get_db()
    conn.execute("""
    INSERT INTO jobs (id, user_id, model_name, model_label, params, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
    """, (job_id, user_id, model_name, model_label, json.dumps(params), datetime.now().isoformat()))
    conn.commit()
    conn.close()

def save_material(job_id, mat_data):
    conn = get_db()
    conn.execute("""
    INSERT INTO materials (
        job_id, name, formula, crystal_system, space_group_symbol, 
        space_group_number, elemental_fraction, avg_electronegativity, 
        valence_electrons, cif_data, full_data
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (
        job_id,
        mat_data.get("name"),
        mat_data.get("formula"),
        mat_data.get("crystal_system"),
        mat_data.get("space_group_symbol"),
        mat_data.get("space_group_number"),
        json.dumps(mat_data.get("elemental_fraction_vector", {})),
        mat_data.get("avg_electronegativity", 0.0),
        mat_data.get("valence_electrons", 0),
        mat_data.get("cif_data", ""),
        json.dumps(mat_data)
    ))
    conn.commit()
    conn.close()

def get_user_history(user_id):
    conn = get_db()
    jobs = conn.execute("SELECT * FROM jobs WHERE user_id = ? ORDER BY created_at DESC", (user_id,)).fetchall()
    
    result = []
    for job in jobs:
        job_dict = dict(job)
        job_dict["job_id"] = job_dict["id"] # Map 'id' to 'job_id' for frontend
        job_dict["params"] = json.loads(job_dict["params"])
        
        mats = conn.execute("SELECT * FROM materials WHERE job_id = ?", (job_dict["id"],)).fetchall()
        job_dict["materials"] = []
        for m in mats:
            m_dict = json.loads(m["full_data"])
            m_dict["cif_data"] = m["cif_data"] 
            job_dict["materials"].append(m_dict)
            
        result.append(job_dict)
        
    conn.close()
    return result

def get_user_by_token(token):
    conn = get_db()
    user = conn.execute("SELECT * FROM users WHERE token = ?", (token,)).fetchone()
    conn.close()
    return dict(user) if user else None

def update_user_token(user_id, token):
    conn = get_db()
    conn.execute("UPDATE users SET token = ? WHERE id = ?", (token, user_id))
    conn.commit()
    conn.close()

def update_user_profile(user_id, name=None, institution=None):
    conn = get_db()
    if name:
        conn.execute("UPDATE users SET name = ? WHERE id = ?", (name, user_id))
    if institution:
        conn.execute("UPDATE users SET institution = ? WHERE id = ?", (institution, user_id))
    conn.commit()
    conn.close()

def get_materials_by_job(job_id):
    conn = get_db()
    mats = conn.execute("SELECT * FROM materials WHERE job_id = ?", (job_id,)).fetchall()
    result = []
    for m in mats:
        m_dict = json.loads(m["full_data"])
        # Add basic fields explicitly if they aren't in full_data
        m_dict["name"] = m["name"]
        m_dict["formula"] = m["formula"]
        m_dict["crystal_system"] = m["crystal_system"]
        m_dict["space_group_symbol"] = m["space_group_symbol"]
        result.append(m_dict)
    conn.close()
    return result

def get_material_cif(job_id, name):
    conn = get_db()
    row = conn.execute("SELECT cif_data FROM materials WHERE job_id = ? AND name = ?", (job_id, name)).fetchone()
    conn.close()
    return row["cif_data"] if row else None

def get_material(job_id, name):
    conn = get_db()
    row = conn.execute("SELECT * FROM materials WHERE job_id = ? AND name = ?", (job_id, name)).fetchone()
    conn.close()
    return dict(row) if row else None
