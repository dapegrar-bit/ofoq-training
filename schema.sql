create table if not exists users(id serial primary key,name text not null,email text unique not null,phone text not null,pass text not null,role text not null default 'trainee' check(role in('trainee','admin')));
create table if not exists sessions(token text primary key,user_id int not null references users on delete cascade,expires timestamptz not null);
create table if not exists courses(id serial primary key,title text not null,summary text not null,price numeric(10,2) not null check(price>=0),hours int not null,seats int not null check(seats>=0),link text not null default '');
create table if not exists orders(id serial primary key,user_id int not null references users,course_id int not null references courses,amount numeric(10,2) not null,bank_ref text not null,receipt bytea not null,mime text not null,status text not null default 'pending' check(status in('pending','approved','rejected')),reason text,reviewed_by int references users,reviewed_at timestamptz,created timestamptz default now());
create unique index if not exists one_live_order on orders(user_id,course_id) where status<>'rejected';
create unique index if not exists one_ref on orders(bank_ref) where status<>'rejected';
create table if not exists audit(id serial primary key,user_id int,action text not null,at timestamptz default now());
create table if not exists bank_imports(id serial primary key,by_user int not null references users,rows jsonb not null,at timestamptz default now());
create table if not exists bank_tx(id serial primary key,import_id int not null references bank_imports,ref text not null,amount numeric(10,2) not null,unique(ref,amount));
create table if not exists lectures(id serial primary key,course_id int not null references courses,title text not null,starts timestamptz not null,link text,recording text,code text,open_until timestamptz);
create table if not exists attendance(lecture_id int references lectures,user_id int references users,at timestamptz default now(),primary key(lecture_id,user_id));
create table if not exists questions(id serial primary key,course_id int not null references courses,kind text not null check(kind in('pre','post')),body text not null,options text[] not null,correct int not null);
create table if not exists attempts(user_id int references users,course_id int references courses,kind text,score int not null,total int not null,primary key(user_id,course_id,kind));
create table if not exists certificates(code text primary key,user_id int not null references users,course_id int not null references courses,issue_no int not null,request_key uuid unique not null,at timestamptz default now(),unique(user_id,course_id,issue_no));

alter table users add column if not exists identity_enc text;
alter table users add column if not exists stage text;
alter table users add column if not exists city text;
alter table users add column if not exists occupation text;
alter table users add column if not exists profile_complete boolean not null default false;
create table if not exists course_art(course_id int references courses on delete cascade,kind text check(kind in ('cover','logo')),data bytea not null,mime text not null,primary key(course_id,kind));
create table if not exists news(id serial primary key,title text not null,summary text not null,source text not null,url text not null,created timestamptz default now());
create table if not exists site_settings(key text primary key,value text not null);

alter table users add column if not exists account_state text not null default 'active';

create table if not exists login_otp(user_id int primary key references users on delete cascade,token text unique not null,salt text not null,digest text not null,email text not null,pass_snapshot text not null,target text not null,expires timestamptz not null,sent_at timestamptz not null default now(),attempts int not null default 0);

create table if not exists messages(id serial primary key,trainee_id int not null references users on delete cascade,sender text not null check(sender in('trainee','admin','bot')),body text not null,seen boolean not null default false,at timestamptz not null default now());
